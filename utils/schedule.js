import schedule from 'node-schedule' //스케쥴러
import moment from 'moment-timezone';
import {addTickers, api, convExchange, filterNewData, getApiToken, getFirestoreData} from './callApi.js';
import {calcTimerDelay} from "./calcTimerDelay.js";
import {doc, setDoc} from "firebase/firestore";
import {db} from './firebaseConfig.js';
import logger from "../logger/winstonLogger.js";
import {db_sql} from "../config/sql.js";

var delay = 0;
let callSchedule = null;


//프로그램 구동시 실행
export const fistOnDelay = async() => {
   const fnName = '(firstOnDelay)';
   const nowDate = moment.tz("America/New_York");

   logger.info(fnName,{message: `${nowDate.format("YYYY-MM-DD HH:mm:ss")} Server on call firstOnDelay()`});
   delay = calcTimerDelay();
   setDelaySchedule();

   await getApiToken(); //한국투자증권 api접근토큰 업데이트
   await convExchange(); //환율정보 가져오기
}

//매 정각마다 작동
export const getDelay_1hour = schedule.scheduleJob('00 00 */1 * * *', function(){
   const fnName = '(getDelay_1hour)';
   const nowDate = moment.tz("America/New_York");
   delay = calcTimerDelay();

   logger.info(fnName,{message: `${nowDate.format("YYYY-MM-DD HH:mm:ss")} activate 1hour scheduler`});
   setDelaySchedule();
});

/** 기존 스케쥴을 캔슬하고 새 스케쥴을 만드는 함수 */
function setDelaySchedule(){
   const fnName = '(setDelaySchedule)';

   schedule.cancelJob(callSchedule);   //기존 스케쥴 캔슬
   logger.info(fnName, {message: `기존 스케쥴 캔슬`});

   //새로운 스케쥴
   callSchedule = schedule.scheduleJob(`00 */${delay} * * * *`, async function () {
      try {
         const nowDate = moment.tz("America/New_York");
         const data = await api({
            section: 'alltickers',
            topic: 'pressrelease',
            items: 20,
            page: 1,
            'extra-fields': 'id',
            exchange: "'NASDAQ','NYSE','AMEX'"
         });

         //data가 정상적인경우 null이 아님
         if(data !== null){
            console.log(data.data);
            logger.info(fnName, {message: `api call 데이터 =>\r\n ${data.data.length}`});
            const storeData = await getFirestoreData();     //스토어의 데이터

            const date = nowDate.format("YYYY-MM-DD");
            const time = nowDate.format("HH:mm");

            //firebase양식과 같이 newData와 list로 분리한 객체
            const convData = filterNewData(storeData, data.data);

            logger.info(fnName, {message: `새로운 뉴스 => ${(convData && convData.length > 0) ? convData.length : "없음"}\r\n`})

            //firebase에 데이터 추가
            const docRef = doc(db, 'newslist', date);
            const _insert = {
               "newData" : convData.newData,
               "list" : convData.list,
               "time" : time
            };
            await setDoc(docRef ,_insert);
         }
      }catch (error){
         logger.error(fnName, {message: `${error}`});
      }
   });
   logger.info(fnName, {message: `새로운 스케쥴 실행 delay: ${delay} min`});
}

//매 30분마다 거시경제 뉴스 가져오기
export const getGeneralNews_30min = schedule.scheduleJob('00 */30 * * * *', async function (){
   const fnName = '[getGeneralNews]';

   try {
      const data = await api({
         section: 'general',
         items: 20,
         page: 1,
         'extra-fields': 'id'
      });

      if(data !== null){
         logger.info(fnName, {message: 'get New general news! => '+data.data.length});
         const date = moment().format("YYYY-MM-DD");
         const time = moment().format("HH:mm");

         //firebase에 데이터 추가
         const docRef = doc(db, 'generalnews', date);
         const _insert = {
            "list" : data.data,
            "time" : time
         };
         await setDoc(docRef ,_insert);
      }
   }catch (e){
      logger.error(fnName, {message: e});
   }
});

//한국시간 10시에 환율/티커들 추가
export const getExchange_10am = schedule.scheduleJob('00 00 01 * * *', async function () {
   const fnName = '(getExchange_10am)';

   logger.info(fnName, {message: `get Exchange data to api`});
   await convExchange();
   //나스닥 아멕스 뉴욕 세개
   logger.info(fnName, {message: `get Ticker's data`});
   await addTickers('NASDAQ');
   await addTickers('NYSE');
   await addTickers('NYSE MKT');
});

//한국시간 기준 오전 7시 저녁7시 두번(12시간마다 api토큰 갱신)
export const getExchange_7am = schedule.scheduleJob('00 00 22 * * *', async function () {
   const fnName = '(getExchange_7am)';
   logger.info(fnName, {message:"한국시간 오전7시 api접근 토큰 업데이트"});

   await getApiToken(); //한국투자증권 api접근토큰 업데이트
});
export const getExchange_7pm = schedule.scheduleJob('00 00 10 * * *', async function () {
   const fnName = '(getExchange_7pm)';
   logger.info(fnName, {message:"한국시간 오후7시 api접근 토큰 업데이트"});

   await getApiToken(); //한국투자증권 api접근토큰 업데이트
});

//앱장 끝날때 조회종목 초기화
export const resetTickerRank = schedule.scheduleJob('00 00 22 * * *', async function(){
   const fnName = "[resetTickerRank]";

   logger.info(fnName, {message:"오늘의 조회종목을 초기화합니다"});
   try {
      const queryData = `Delete from find_rank`;

      db_sql.query(queryData, (error, result, fields) => {
         try {
            if(error) throw error;

            logger.error(fnName, {message: "조회종목 초기화 성공"});
         }catch (e){
            logger.error(fnName, {message: "조회종목 초기화 중 오류"+e});
         }
      });
   }catch (e){
      logger.error(fnName, {message: "조회종목 초기화 중 오류"+e});
   }
});
