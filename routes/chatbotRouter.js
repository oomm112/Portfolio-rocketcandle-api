import express from "express";
import logger from "../logger/winstonLogger.js";
import axios from "axios";
import {db_sql} from "../config/sql.js";
import {addFindTicker, getTokenOnDB} from "../utils/callApi.js";
import {convExchange} from "../utils/calcTimerDelay.js";

const router = express.Router();
const queryTag = '[ChatBot]';

//최신 뉴스 타이틀 조회
router.get('/news', async function(req, res){
    //logger.info(`${queryTag} news`, {message: JSON.stringify(req)});

    try {
        const url = "https://stocknewsapi.com/api/v1/category";
        const news = await axios({
            url: url,
            method: "get",
            params:{
                section: 'alltickers',
                topic: "pressrelease",
                exchange: "NASDAQ,NYSE,AMEX",
                items: 5,
                page: 1,
                token: process.env.NEWS_TOKEN,
                country: "USA",
                'extra-fields': 'id'
            }
        });

        const list = [];
        if(news.status === 200 && news.data.data.length > 0){
            for(let i = 0; i < news.data.data.length; i++){
                const data = news.data.data[i];
                const news_id = data.news_id;

                if(data.tickers.length < 1){
                    continue;
                }

                const item = {
                    title: data.tickers[0],
                    description: data.title,
                    link:`https://rocketcandle.kr/detail/${news_id}`
                }

                list.push(item);
            }

            //claud api 번역기능
            const titles = list.map(item => {
                return{
                    type: 'text',
                    text: `translate this to korean: ${item.description}`
                }
            });

            const ai_url = process.env.CLAUD_URL;
            try {
                const ai_data = await axios({
                    url: ai_url,
                    method: 'post',
                    data:{
                        model : 'claude-3-haiku-20240307',  //고정 제일낮은 요금제
                        messages: [
                            {
                                role: 'user',
                                content: titles
                            }
                        ],
                        max_tokens: 1024
                    },
                    headers:{
                        "x-api-key": process.env.CLAUD_KEY,
                        "Content-Type": "application/json",
                        "anthropic-version" : "2023-06-01"
                    }
                });

                //유효성
                if(ai_data.status === 200){
                    const translate_datas = ai_data.data.content[0].text.split('\n').filter(item => item !== '');

                    for(let i = 0; i < list.length; i++){
                        list[i].description = translate_datas[i];
                    }
                }
            }catch (e){
                logger.error(queryTag, {message: 'ai_번역에러 => '+e.response});
            }

            return res.json( {
                items: list
            });
        }else{
            return res.json({text: '조회에 실패했습니다.'});
        }
    }catch (e){
        logger.error(queryTag, {message: '챗봇 뉴스 에러 => '+e});

        return res.json({text: '조회에 실패했습니다.'});
    }
});

//주식 티커로 정보 검색할시
router.get('/info', async function(req, res){
    logger.info(`${queryTag} info`, {message: JSON.stringify(req.query)});

    try {
        const data = await axios({
            method: 'get',
            url: `https://eodhd.com/api/fundamentals/${req.query.ticker}`,
            params:{
                api_token: process.env.EOD_TOKEN,
                fmt: 'json'
            }
        });

        if(data.status === 200){
            //기본정보
            const general = data.data.General;
            const ticker = general.Code;
            const country = general.CountryName;
            const exchange = general.Exchange;
            const name = general.Name;

            //가격
            const access_token = await getTokenOnDB();

            if(!access_token){
                logger.error(queryTag, {message: '가격조회 토큰 발급 api error'});
                return res.json({text: '조회에 실패했습니다.'});
            }

            const price_data = await axios({
                method: 'get',
                url : `https://openapi.koreainvestment.com:9443/uapi/overseas-price/v1/quotations/price`,
                headers : {
                    appkey: process.env.KOR_FINANCIAL_KEY,
                    appsecret: process.env.KOR_FINANCIAL_SECRET_KEY,
                    tr_id: "HHDFS00000300",
                    custtype: "P",
                    authorization: `Bearer ${access_token}`
                },
                params:{
                    AUTH: "",
                    EXCD: convExchange(exchange),
                    SYMB: req.query.ticker.toUpperCase()
                }
            });

            //종목 검색횟수 증가
            addFindTicker(req.query.ticker.toUpperCase(), name);

            //최종? 하이라이트인듯
            const highlights = data.data.Highlights;
            const marketCap = highlights.MarketCapitalization.toLocaleString();

            //유동주식
            const sharesStats = data.data.SharesStats;
            const shareOutStanding = sharesStats.SharesOutstanding;    //총 주식 수
            const sharesFloat = sharesStats.SharesFloat;               //유동주식 수
            const floatPercent = Math.round((sharesFloat/shareOutStanding)*100); //유동주식 비율

            //기술적분석
            const technical = data.data.Technicals;
            const week52High = technical['52WeekHigh'];    //52주 최고가
            const week52Low = technical['52WeekLow'];      //52주 최저가

            const day50MA = technical['50DayMA'];           //50일선
            const day200MA = technical['200DayMA'];         //200일선

            //가격
            const parse_price = price_data.data.output;
            const price = `${parse_price.last}$ (${parse_price.rate}%)`;

            let text =
                `￣￣￣￣￣￣￣￣￣￣￣￣￣￣\n▶ 기본 정보\n\n${ticker} [${country}/${exchange}]\n${name.replaceAll(".", " .")}\n\n• 시가총액 : ${marketCap} ($)\n• 총 주식수 : ${shareOutStanding.toLocaleString()} (주)\n• 유동 주식수 : ${sharesFloat.toLocaleString()} (주) [${floatPercent}%]\n\n`;
            text += `▶ 종목시세\n\n• 현재가 : ${price} \n\n`;
            text += `▶ 기술적 분석\n\n• 52주 최고가 : ${week52High} $\n• 52주 최저가 : ${week52Low} $\n\n• 50일선 : ${day50MA}\n• 200일선 : ${day200MA}\n\n`;

            return res.json({
                title: '[종목 조회]',
                description: text,
                bottom: `더 많은 정보를 보시려면?\nhttps://rocketcandle.kr/findTicker/${ticker.toUpperCase()}`
            });
        }else{
            logger.error(queryTag, {message: 'api error'});
            return res.json({text: '조회에 실패했습니다.'});
        }
    }catch (e){
        console.error(e);
        logger.error(queryTag, {message: e});
        return res.json({text: '조회에 실패했습니다.'});
    }
});

//티커 순위조회
router.get('/rank', function(req, res){
    logger.info(`${queryTag} rank`, {message: "조회 요청"});
    try {
        const queryData = `select * from find_rank order by find desc limit 3`;
        db_sql.query(queryData, (error, result, fields) => {
            try {
                if(error) throw error;

                logger.info(`${queryTag}`,{message: `불러온 데이터 => `+JSON.stringify(result)});
                return res.json({data: result});
            }catch (e){
                logger.error(`${queryTag}`, {message: '검색 종목 랭크 조회중 오류 : '+e.message});

                return res.json({text: '조회에 실패했습니다.'});
            }
        });
    }catch (e){
        logger.error(`${queryTag}`, {message: '검색 종목 랭크 조회중 오류 : '+e.message});

        return res.json({text: '조회에 실패했습니다.'});
    }
});

//랜덤 운세조회
router.get('/fortune', async function(req, res) {
        try {
            const queryData = `select text from fortune_data order by rand() limit 1`;

            logger.info(`${queryTag} fortune`,{message: `req User-Agent=> ${req.header('User-Agent')}`});
            db_sql.query(queryData,(error, result, fields) => {
                try {
                    if(error) throw error;

                    let text = '';
                    for(let item of result){
                        text = item.text;
                    }

                    return res.json({text: `💰 오늘의 운세\n\n${text}`});
                }catch (e){
                    logger.error(`${queryTag} fortune`, {message: 'fortune 에러 : '+e.message});

                    return res.json({text: '조회에 실패했습니다.'});
                }
            });
        }catch (e){
            logger.error(`${queryTag} fortune`, {message: 'fortune 에러 : '+e.message});

            return res.json({text: '조회에 실패했습니다.'});
        }
    }
);

export default router;
