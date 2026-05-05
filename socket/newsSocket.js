import {WebSocketServer} from "ws"
import logger from "../logger/winstonLogger.js";
import {db_sql} from "../config/sql.js";

export const newsWebsocket = () => {
    const wss = new WebSocketServer({port:3011});
    const queryTag = '[websocket]';

    const queryData = 'select * from find_rank order by find desc limit 10';
    wss.on("connection", async (ws, request) => {
        logger.info('[websocket] ', {message: `Socket Connect ${request.socket.remoteAddress}`});
        ws.on("message", async data => {
            logger.info('[websocket]', {message: `Socket recieve Data => ${data}`});

            const json_data = JSON.parse(data);
            if(json_data.subscribe === "rank"){
                let list = [];

                ws.interval = setInterval(() => {
                    db_sql.query(queryData, (error, result) => {
                        try {
                            if (error) throw error;
                            logger.info(`${queryTag}`,{message: `불러온 데이터 => `+JSON.stringify(result)});

                            result.map(a => {
                                const filter = list.filter(item => {
                                    return a.ticker === item.ticker;
                                });
                                a.up = filter && a.find > filter[0].find;

                                return a;
                            });
                            list = result;

                            ws.send(JSON.stringify(result));
                        } catch (e) {
                            logger.error(`${queryTag}`, {message: '데이터 조회 오류 : '+e.message});

                            ws.send({message:"error", error:"1"});
                        }
                    });
                }, 50000);  //50초 마다 돌음

                //처음들어올시
                db_sql.query(queryData, (error, result) => {
                    try {
                        if (error) throw error;
                        logger.info(`${queryTag}`,{message: `불러온 데이터 => `+JSON.stringify(result)});

                        list = result;
                        ws.send(JSON.stringify(result.map(item => {
                            return{
                                ...item,
                                up: false
                            }
                        })));
                    } catch (e) {
                        logger.error(`${queryTag}`, {message: '데이터 조회 오류 : '+e.message});

                        ws.send({message:"error", error:"1"});
                    }
                });
            }
        });

        ws.on('close', () =>{
            logger.info('[websocket]', {message:`Socket disconnect => ${request.socket.remoteAddress}`});
            clearInterval(ws.interval);
        })

        ws.on('error', (error) => {
            logger.error('[websocket]', {message: `Socket has Error => ${error} ${request.socket.remoteAddress}`});
        });
    })
}
