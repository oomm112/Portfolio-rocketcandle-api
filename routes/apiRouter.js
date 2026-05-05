import express from "express";
import {db_sql} from "../config/sql.js";
import logger from "../logger/winstonLogger.js";
import moment from "moment-timezone";
import axios from "axios";
import {XMLParser} from "fast-xml-parser";
import {addFindTicker} from "../utils/callApi.js";

const router = express.Router();
const queryTag = '[Query]';

/**
 * ticker search (이름 및 글자로 검색)
 * */
router.get('/find-ticker', function(req, res){
  try {
    const value = req.query?.value;

    logger.info("[find-ticker origin]",{message:`${req.headers['x-forwarded-for'] ||  req.connection.remoteAddress}`});
    if(!value){
      logger.info('[find-ticker]',{message: `req User-Agent=> ${req.header('User-Agent')} / keyword is null`});
      return res.json([]);
    }

    const queryData = `select * from tickers where ticker LIKE '%${value}%' or name LIKE '%${value}%'`;

    logger.info('[find-ticker]',{message: `req User-Agent=> ${req.header('User-Agent')} / keyword = ${value}`});
    db_sql.query(queryData, (error, result) => {
      try {
        if(error) throw error;
        res.json(result);
        logger.info(queryTag, {message: '/api/find-ticker result => '+ result.length});
      }catch (e){
        logger.error(queryTag, {message: '/api/find-ticker 에러 : '+e.message});
      }
    });
  }catch (e){
    logger.error('[find-ticker] Error', {message: e.message});
    return res.json({});
  }
});

/**
 * Insider Transaction Api
 *
 * params => cik
 * */
router.get('/insider-transactions', async function(req, res){
  const cik = req.query.cik;
  const data = [];
  const limitDay = moment().subtract(2, 'y').format('YYYY-MM-DD');

  logger.info('[Insder Transactions]',{message: `request CIK => ${cik} /req User-Agent=> ${req.header('User-Agent')} /IP => ${req.header('host')}`});
  try{
    //edgar Api 전체 Sec문서 가져오기
    const response = await axios.get(`https://data.sec.gov/submissions/CIK${String(cik).padStart(10, '0')}.json`,{
      headers:{
        "User-Agent": 'Rokcetcandle rocketcandle.info@gmail.com'
      }
    });
    logger.info('[Insider Transactions] Get Sec response ',{message: response.status});

    //status === 200인경우
    if(response.status === 200) {
      const recent = response.data.filings.recent;
      const links = [];
      const itemLinks = [];

      //sec 문서 Link 컨버트
      for (let i = 0; i < recent.acceptanceDateTime.length; i++) {
        if(recent.form[i] !== '4' && recent.form[i] !== '3' && recent.form[i] !== '5')continue;
        const accessionNumber = recent.accessionNumber[i].replaceAll("-", "");
        const primaryDocument = recent.primaryDocument[i];
        const date = recent.reportDate[i];

        if(new Date(date) >= new Date(limitDay)){
          if (accessionNumber && primaryDocument) {
            const link = `https://www.sec.gov/Archives/edgar/data/${cik}/${accessionNumber}/${primaryDocument.split("/")[1]}`;
            const item_link = `https://www.sec.gov/Archives/edgar/data/${cik}/${accessionNumber}/${primaryDocument}`;

            links.push(link);
            itemLinks.push(item_link);
          }
        }
      }

      //스크래핑
      if(links.length > 0){
        const chart_data = [];  //차트데이터

        let now_year, now_month;  //현재 연도 및 월
        let sel_amount = 0;
        let buy_amount = 0; //판매 또는 구매 수량 합산
        let sel_cnt = 0;
        let buy_cnt = 0;       //판매 또는 구매 횟수

        for (let i = 0; i < links.length; i++) {
          try {
            //if(data.length > 50)break;

            const link = links[i];
            if (link) {
              const htmlResponse = await axios.get(link, {
                headers: {
                  'User-Agent': 'Rokcetcandle rocketcandle.info@gmail.com',
                  'Accept-Encoding':'gzip, deflate',
                  'Host':'www.sec.gov'
                }
              });

              if (htmlResponse.status === 200) {
                //XML parser
                const options = {ignoreAttributes : false}
                const parser = new XMLParser(options);
                const jsonFile = parser.parse(htmlResponse.data);

                //json parsing
                const list = jsonFile.ownershipDocument;
                const ownerLen = list.reportingOwner.length;

                //거래자 이름
                let owner;
                if(ownerLen){
                  owner = list.reportingOwner[0].reportingOwnerId.rptOwnerName;
                }else{
                  owner = list.reportingOwner.reportingOwnerId.rptOwnerName;
                }

                //워런트 제외 일반주식 거래내역이 있는경우에만
                if(list.hasOwnProperty('nonDerivativeTable')){
                  const nonDerivativeTable = list.nonDerivativeTable;
                  //거래내역이 있는경우에만
                  if(nonDerivativeTable.hasOwnProperty('nonDerivativeTransaction')){
                    const not_warrent_list = nonDerivativeTable['nonDerivativeTransaction'];
                    const list_len = not_warrent_list.length;

                    if(list_len){
                      //날짜정렬
                      const sort_list = not_warrent_list.sort((a, b) => {
                        return new Date(b.transactionDate.value) - new Date(a.transactionDate.value)
                      });

                      for(let j = 0; j < sort_list.length; j++){
                        //내역 길이만큼 반복
                        const year = sort_list[j].transactionDate.value.split("-")[0];   //연도
                        const month = sort_list[j].transactionDate.value.split("-")[1];  //월
                        const amount = sort_list[j].transactionAmounts.transactionShares.value;  //거래갯수
                        const disposeCode = sort_list[j].transactionAmounts.transactionAcquiredDisposedCode.value; //취득(A) or 처분(D)

                        //chartData len이 4를 초과하는경우 넘김
                        if(chart_data.length > 4)break;

                        //연도 및 월별 거래내역 필터
                        if(!now_year && !now_month){
                          now_month = month;
                          now_year = year;
                          if(disposeCode === 'D'){
                            sel_amount += amount;
                            sel_cnt += 1;
                          }else{
                            buy_amount += amount;
                            buy_cnt +=1;
                          }
                        }else{
                          if((now_year !== year || now_month !== month) || (now_year !== year && now_month !== month)){
                            //이전과 연도 또는 월이 다른경우 데이터추가
                            const item = {
                              year : now_year,
                              month : now_month,
                              sel_amount : sel_amount,
                              buy_amount : buy_amount,
                              sel_cnt : sel_cnt,
                              buy_cnt : buy_cnt
                            };
                            chart_data.push(item);

                            //이번 데이터로 변경
                            now_month = month;
                            now_year = year;
                            if(disposeCode === 'D'){
                              sel_amount = amount;
                              sel_cnt = 1;
                            }else{
                              buy_amount = amount;
                              buy_cnt = 1;
                            }
                          }else{
                            if(disposeCode === 'D'){
                              sel_amount += amount;
                              sel_cnt += 1;
                            }else{
                              buy_amount += amount;
                              buy_cnt +=1;
                            }
                          }
                        }

                        const item = {
                          type : sort_list[j].securityTitle.value,
                          date : sort_list[j].transactionDate.value,
                          transactionCode : sort_list[j].transactionCoding.transactionCode,
                          amount : amount,
                          disposedCode : disposeCode,
                          hasAmount : sort_list[j].postTransactionAmounts.sharesOwnedFollowingTransaction.value,
                          isDirect : sort_list[j].ownershipNature.directOrIndirectOwnership.value === 'D',
                          name : owner,
                          link : itemLinks[i]
                        }
                        data.push(item);
                      }
                    }else{
                      //내역 길이만큼 반복
                      const year = nonDerivativeTable['nonDerivativeTransaction'].transactionDate.value.split("-")[0];   //연도
                      const month = nonDerivativeTable['nonDerivativeTransaction'].transactionDate.value.split("-")[1];  //월
                      const amount = nonDerivativeTable['nonDerivativeTransaction'].transactionAmounts.transactionShares.value;  //거래갯수
                      const disposeCode = nonDerivativeTable['nonDerivativeTransaction'].transactionAmounts.transactionAcquiredDisposedCode.value; //취득(A) or 처분(D)

                      //chartData len이 4를 초과하는경우 넘김
                      if(chart_data.length > 4)break;

                      //연도 및 월별 거래내역 필터
                      if(!now_year && !now_month){
                        now_month = month;
                        now_year = year;
                        if(disposeCode === 'D'){
                          sel_amount += amount;
                          sel_cnt += 1;
                        }else{
                          buy_amount += amount;
                          buy_cnt +=1;
                        }
                      }else{
                        if((now_year !== year || now_month !== month) || (now_year !== year && now_month !== month)){
                          //이전과 연도 또는 월이 다른경우 데이터추가
                          const item = {
                            year : now_year,
                            month : now_month,
                            sel_amount : sel_amount,
                            buy_amount : buy_amount,
                            sel_cnt : sel_cnt,
                            buy_cnt : buy_cnt
                          };
                          chart_data.push(item);

                          //이번 데이터로 변경
                          now_month = month;
                          now_year = year;
                          if(disposeCode === 'D'){
                            sel_amount = amount;
                            sel_cnt = 1;
                          }else{
                            buy_amount = amount;
                            buy_cnt = 1;
                          }
                        }else{
                          if(disposeCode === 'D'){
                            sel_amount += amount;
                            sel_cnt += 1;
                          }else{
                            buy_amount += amount;
                            buy_cnt +=1;
                          }
                        }
                      }

                      const date = `${nonDerivativeTable['nonDerivativeTransaction'].transactionDate.value.split("-")[0]}-${nonDerivativeTable['nonDerivativeTransaction'].transactionDate.value.split("-")[1]}-${nonDerivativeTable['nonDerivativeTransaction'].transactionDate.value.split("-")[2]}`
                      const item = {
                        type : nonDerivativeTable['nonDerivativeTransaction'].securityTitle.value,
                        date : date,
                        transactionCode : nonDerivativeTable['nonDerivativeTransaction'].transactionCoding.transactionCode,
                        amount : amount,
                        disposedCode : disposeCode,
                        hasAmount : nonDerivativeTable['nonDerivativeTransaction'].postTransactionAmounts.sharesOwnedFollowingTransaction.value,
                        isDirect : nonDerivativeTable['nonDerivativeTransaction'].ownershipNature.directOrIndirectOwnership.value === 'D',
                        name : owner,
                        link : itemLinks[i]
                      }
                      data.push(item);
                    }
                  }
                }
              }
            }
          } catch (e) {
            logger.error('[Insider Transactions] crawling Error',{message: e});
            res.json({error: 'crawling', message:e.message});
          }
        }
        //중복이아닌 데이터가 남은경우
        if(now_year && now_month){
          const item = {
            year : now_year,
            month : now_month,
            sel_amount : sel_amount,
            buy_amount : buy_amount,
            sel_cnt : sel_cnt,
            buy_cnt : buy_cnt
          };
          chart_data.push(item);
        }
        res.json({chartData: chart_data, list: data});
      }else{
        res.json(undefined);
      }
    }
  }catch (e){
    logger.error('[Insider Transactions] api error',{message: e});
    res.json({error: 'api', message:e});
  }
});

/**
 *  검색한 티커 목록 추가하기
 * */
router.get('/addFindTicker', async function(req, res){
  if(!req.query.ticker){
    return null;
  }

  const ticker = req.query?.ticker.toUpperCase();
  const queryData = `select * from tickers where ticker = '${ticker}'`;

  logger.info('[find-ticker] addFindTicker',{message: `req User-Agent=> ${req.header('User-Agent')} / keyword = ${ticker}`});
  db_sql.query(queryData, (error, result) => {
    try {
      if(error) throw error;

      const items = result;
      if(items.length > 0){
        const name = items[0].name;

        addFindTicker(ticker, name);

        return res.json({message:"요청 완료"});
      }else{
        return null;
      }
    }catch (e){
      logger.error(queryTag, {message: '/api/find-ticker 에러 : '+e.message});

      return null;
    }
  });
});

/**
 * 많이 찾은 종목 조회 10개
 * */
router.get('/getRankTicker', function(req, res){
  try {
    const queryData = `select * from find_rank order by find desc limit 10 desc`;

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

/**
 * Offering List Api
 *
 * params => cik
 * */
// router.get('/api/offering', async function(req, res) {
//   const cik = req.query.cik;
//
//   //edgar Api 전체 Sec문서 가져오기
//   const response = await axios.get(`https://data.sec.gov/submissions/CIK${String(cik).padStart(10, '0')}.json`, {
//     headers: {
//       "User-Agent": 'Rokcetcandle rocketcandle.info@gmail.com'
//     }
//   });
//
//   //status === 200인경우
//   if (response.status === 200) {
//     const recent = response.data.filings.recent;
//     const items = [];
//     const basic_url = 'https://www.sec.gov/Archives/edgar/data/';
//
//     //sec 문서 Link 컨버트
//     for (let i = 0; i < recent.accessionNumber.length; i++) {
//       const form = recent.form[i].replaceAll('-','').toLowerCase();
//
//       const item = {
//         accessionNumber : recent.accessionNumber[i],
//         filingDate : recent.filingDate[i],
//         form : recent.form[i],
//         fileNumber : recent.fileNumber[i],
//         filmNumber : recent.filmNumber[i],
//         primaryDocument : recent.primaryDocument[i],
//         link : `${basic_url}/${String(cik).padStart(10, '0')}/${recent.accessionNumber[i].replaceAll("-", "")}/${recent.primaryDocument[i].replaceAll(form, 'exfilingfees')}`
//       };
//
//       items.push(item);
//     }
//
//     //filtering
//     const conv_item = items.filter(item => /S-1/.test(item.form)||/S-3/.test(item.form));
//     if(conv_item && conv_item.length > 0){
//       res.json({item: conv_item});
//       for(let i = 0; i < conv_item.length; i++){
//         const htmlResponse = await axios.get(conv_item.link, {
//           headers: {
//             'User-Agent': 'Rokcetcandle rocketcandle.info@gmail.com',
//             'Accept-Encoding':'gzip, deflate',
//             'Host':'www.sec.gov'
//           }
//         });
//
//         if(htmlResponse.status === 200){
//           const data = htmlResponse.data;
//           const $ = cheerio.load(data);
//
//           console.log('성공');
//         }else{
//           console.log('없음')
//         }
//       }
//     }
//
//
//     res.json({items: items.filter(item => /S-1/.test(item.form)||/S-3/.test(item.form))});
//   }
//
// });

export default router;
