import moment from "moment-timezone";
import logger from "../logger/winstonLogger.js";

/** 써머타임 및 아닌 시간 또는 휴일을 계산해서 timer delay를 반환해주는 함수 */
export function calcTimerDelay(){
    const fnName = '(calcTimerDelay)';

    const holiday = [0, 6];     //주말 토/일 요일
    let isDst = false;

    const date = moment.tz("America/New_York");
    const week = moment.tz("America/New_York").day();

    logger.info(fnName,{message: `Date: ${date.format("YYYY-MM-DD HH:mm:ss")} , Week: ${week}`});
    if(holiday.includes(week)){     //토요일 이나 일요일인경우
        logger.info(fnName, {message: `return 10 min`});
        return 10;  //분단위
    }else{
        const month = date.month()+1;
        if(month >= 3 && month <= 11){  //서머타임 기간
            if(month === 3) {    //3월인경우 DST시작 시간
                const startDSTday = date.week(2).date();
                if (date.date() >= startDSTday) {
                    logger.info(fnName, {message: `Now is DST`});
                    isDst = true;
                }else{
                    logger.info(fnName, {message: `Now is not DST`});
                }
            }
            else if(month === 11){   //DST해제 시간
                const endDSTday = date.week(1).date();
                if(endDSTday > date.date()){
                    logger.info(fnName, {message: `Now is DST`});
                    isDst = true;
                }else{
                    logger.info(fnName, {message: `Now is not DST`});
                }
            }
            else{
                logger.info(fnName, {message: `Now is DST`});
                isDst = true;
            }
        }


        const hour = date.hour();
        if(isDst){  //써머타임인경우
            // 미국 현지시각기준 04:00 ~ 17:00 까지 (프장 1시간전 ~ 본장마감) -> 1분마다
            // 그외 시간 -> 5분마다
            if(hour >= 4 && hour <= 17){
                logger.info(fnName, {message: `return 1 min`});
                return 1;
            }else{
                logger.info(fnName, {message: `return 5 min`});
                return 5;
            }
        }else{  //아닌경우
            // 미국 현지시각기준 05:00 ~ 18:00 까지 (프장 1시간전 ~ 본장마감) -> 1분마다
            // 그외 시간 -> 5분마다
            if(hour >= 5 && hour <= 18){
                logger.info(fnName, {message: `return 1 min`});
                return 1;
            }else{
                logger.info(fnName, {message: `return 5 min`});
                return 5;
            }
        }
    }
}

//한국시간 기준 (평일 오후5시이전 = 데이장/ 이후 전부 동일)
/**
 *  exchange => NASDAQ/NYSE/AMEX
 * */
export function convExchange(exchange){
    const weekday = moment().tz('Asia/Seoul').weekday();
    const hour = moment().tz('Asia/Seoul').hour();

    //월~금
    if(weekday >= 1 && weekday < 6){
        //오후5시이전인경우
        if(hour < 17){
            switch (exchange.toUpperCase()){
                case 'NASDAQ':
                    return "BAQ";
                case 'NYSE MKT':
                    return 'BAA';
                case 'NYSE':
                    return 'BAY';
            }
        }else{
            switch (exchange.toUpperCase()){
                case 'NASDAQ':
                    return "NAS";
                case 'NYSE MKT':
                    return 'AMS';
                case 'NYSE':
                    return 'NYS';
            }
        }
    }else{
        switch (exchange.toUpperCase()){
            case 'NASDAQ':
                return "NAS";
            case 'NYSE MKT':
                return 'AMS';
            case 'NYSE':
                return 'NYS';
        }
    }
}
