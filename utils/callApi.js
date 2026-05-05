import axios from "axios";
import moment from "moment-timezone";
import {collection, doc, getDoc, getDocs, setDoc} from "firebase/firestore";
import {db} from "./firebaseConfig.js";
import logger from "../logger/winstonLogger.js";
import {db_sql} from "../config/sql.js";

export async function api(param){
    const fnName = '(api)'
    const url = 'https://stocknewsapi.com/api/v1/category';

    try {
        logger.info(fnName, {message: `api 호출 param => ${JSON.stringify(param)}`});
        const data = await axios({
            method: 'get',
            url: url,
            params: {
                ...param,
                token: process.env.API_TOKEN
            }
        });

        return data.data;
    }catch (error){
        logger.error(fnName, {message: `${error}`});

        return null;
    }
}

export async function getFirestoreData() {
    const fnName = '(getFirestoreData)';

    const date = moment.tz("America/New_York").format("YYYY-MM-DD");
    const findData = await getDoc(doc(db, 'newslist', date));

    if(findData.exists()){
        logger.info(fnName, {message: `[${date}]컬렉션 데이터 찾음}`});
        return JSON.stringify(findData.data());
    }else{
        //컬렉션 이름리스트
        const collectionNames = (await getDocs(collection(db, 'newslist'))).docs.map((doc) => {
            return doc.id;
        }).sort().reverse();

        const lastCollectName = collectionNames[0];

        const filterData = await getDoc(doc(db, 'newslist', lastCollectName));
        logger.info(fnName, {message: `[${date}] 컬렉션 데이터 못찾음 =>\r\n ${lastCollectName}}`});
        return JSON.stringify(filterData.data());
    }
}

/** 파이어스토어 데이터와 api데이터를 비교하여 new[]/data[]배열로 나눠진 객체리턴 */
export function filterNewData(storeData, apiData){
    if(apiData === null || apiData === undefined) return null;
    if(storeData === null || storeData === undefined) return apiData;

    const fnName = '(filterNewData)';

    try {
        const store = JSON.parse(storeData);
        let mergeList = Array.from(store.list);
        mergeList = mergeList.concat(store.newData);        //newData와 list를 전부 합친 배열

        logger.info(fnName, {message: `Firestore 가져온 데이터 => ${mergeList.length}`});

        //api에서 가져온 데이터를 기존 스토어 데이터와 비교 후 새로운 데이터만 필터
        const filterArray = apiData.filter((item) => {
            return !mergeList.some(other => other.date === item.date && other.title === item.title && other.text === item.text)
        });

        //필터에서 제외된 기존 데이터
        const notFilterArray = apiData.filter((item) => {
            return !filterArray.some(other => other.date === item.date && other.title === item.title && other.text === item.text)
        });

        return {
            list : notFilterArray,
            newData : filterArray
        }
    }catch (error){
        logger.error(fnName, {message: `${error}`});

        return null;
    }
}

/** 환율정보 가져오기 */
export async function getExchange(){
    const fnName = '(getExchange)';
    const url = 'https://www.koreaexim.go.kr/site/program/financial/exchangeJSON';

    try {
        const data = await axios({
            method: 'get',
            url: url,
            params: {
                data: 'AP01',
                authkey: process.env.EXCHANGE_KEY
            }
        });

        return data.data;
    } catch (error) {
        logger.error(fnName, {message: `${error}`});

        return null;
    }
}

/** 환율정보 가져와서 파이어스토어에 넣기 */
export async function convExchange(){
    const fnName = '(convExchange)';
    const data = await getExchange();

    if(data !== null && data.length > 0){
        try {
            const convArr = data.map((exchange) => {
                if(exchange.result === 1){
                    return {
                        "currency": exchange.cur_unit,
                        "name": exchange.cur_nm,
                        "exchange": exchange.deal_bas_r
                    };
                }
            });

            const docRef = doc(db, 'exchange', 'list');
            await setDoc(docRef ,{
                "add_date": moment().format("YYYY-MM-DD HH:mm"),
                "exchange_list":convArr
            });

            logger.info(fnName, {message: `가져온 데이터 => ${convArr.length}`});
        }catch (error){
            logger.error(fnName, {message: `${error}`});
        }
    }
}

/** NASDAQ / NYSE / NYSE MKT 티커들을 매 아침마다 등록 */
export async function addTickers(type){
    logger.info('db 업데이트 시작');
    const response = await axios.get(`https://eodhd.com/api/exchange-symbol-list/${type}?api_token= 663236213f09d6.72590226 &fmt=json&delisted=0&type=common_stock`);

    if(response.status === 200){
        logger.info('받아온 길이 =>' +response.data.length);
        for(let i = 0; i < response.data.length; i++){
            if(response.data[i].exchange === 'NYSE ARCA')continue;
            const queryData = `insert into tickers(ticker, name, exchange) values(?, ?, ?)`;
            const exchange = response.data[i].Exchange !== 'NYSE MKT' ? response.data[i].Exchange : 'AMEX';

            db_sql.query(queryData, [response.data[i].Code, response.data[i].Name, exchange], (error, result) => {
                try {
                    logger.info(`insert ticker => ${response.data[i].Code} / ${response.data[i].Name}/${exchange}`);
                }catch (e){
                    logger.error(queryTag, {message: 'db insert error' +e.message});
                    return res.json({error: 'SQL', message: 'db sql error'});
                }
            });
        }
    }
}

//종목 검색 횟수 늘리기
export function addFindTicker(ticker, name){
    const queryTag = "[addFindTicker]";
    if(!ticker)return;
    if(!name)return;

    //검색했던 종목으로 추가
    const queryData = `insert into find_rank (ticker, name) values (?, ?) on DUPLICATE KEY UPDATE find = find + 1`;

    logger.info(`${queryTag}`,{message: `요청 ticker => ${ticker} / 이름 => ${name}`});
    db_sql.query(queryData,[ticker, name], (error, result, fields) => {
        try {
            if(error) throw error;

            logger.info(`${queryTag}`,{message: `${ticker}가 정상적으로 추가되었습니다`});
        }catch (e){
            logger.error(`${queryTag}`, {message: '검색 종목 추가 중 에러 : '+e.message});
        }
    });
}

//한국투자증권 api접속 토큰 db에서 가져오기
export async function getTokenOnDB(){
    const queryTag = "[getTokenOnDB]";

    return new Promise((resolve, reject) => {
        try {
            //db에 토큰 가져오기
            const queryData = `select token from kor_financial_key where idx = 0`;
            db_sql.query(queryData, (error, result) => {
                try {
                    console.log(result[0].token);
                    resolve(result[0].token);
                }catch (e){
                    logger.error(queryTag, {message: 'db select error' +e.message});
                    reject(null);
                }
            });
        }catch (e){
            logger.error(`${queryTag}`, {message:'한국투자증권 접근토큰 가져오는중 에러 : '+e});
            reject(null);
        }
    });
}

//한국투자증권 api접속 토큰 발급
export async function getApiToken(){
    const queryTag = "[getApiToken]";
    try {
        const token_data = await axios({
            url: "https://openapi.koreainvestment.com:9443/oauth2/tokenP",
            method: "post",
            data: {
                grant_type: "client_credentials",
                appkey: process.env.KOR_FINANCIAL_KEY,
                appsecret: process.env.KOR_FINANCIAL_SECRET_KEY
            }
        });

        if(token_data.status === 200){
            const access_token = token_data.data.access_token;
            const date = moment().tz('Asia/Seoul').format("YYYY-MM-DD HH:mm");
            //db에 토큰 추가
            const queryData = `update kor_financial_key set token = ?, date = ? where idx = 0`;

            db_sql.query(queryData,[access_token, date], (error, result) => {
                try {
                    logger.info(`update token => ${access_token} / ${date}`);
                }catch (e){
                    logger.error(queryTag, {message: 'db update error' +e.message});
                    return res.json({error: 'SQL', message: 'db sql error'});
                }
            });
        }

    }catch (e) {
        logger.error(`${queryTag}`, {message:'한국투자증권 접근토큰 발급중 에러 : '+e.message});
    }
}
