import express from "express";
const app = express();
import {
  getDelay_1hour,
  fistOnDelay,
  getExchange_10am,
  resetTickerRank,
  getGeneralNews_30min
} from "./utils/schedule.js";
import logger from "./logger/winstonLogger.js";
import {newsWebsocket} from "./socket/newsSocket.js";
import cors from 'cors';
import apiRouter from "./routes/apiRouter.js";
import discussRouter from "./routes/discussRouter.js";
import userRouter from "./routes/userRouter.js";
import chatbotRouter from "./routes/chatbotRouter.js";

const port = 3001
app.set('port', port);

const corsOption = {
  origin : ["https://ws.rocketcandle.kr"],
  credential: false,
  optionsSuccessStatus: 200
}

app.options('*',cors());
app.use(cors());
app.use(express.static("public"));
app.use(express.json());
app.use(express.urlencoded({extended: false}));

//router
app.use('/api', cors(), apiRouter);
app.use('/discuss', cors(), discussRouter);
app.use('/user',cors(), userRouter);

//chatbot
app.use('/chatbot', cors(), chatbotRouter);

app.listen(app.get('port'), () => {
  logger.info({message: `Server on port ${port}`});
  fistOnDelay();
  getDelay_1hour;
  getExchange_10am;
  newsWebsocket();
  resetTickerRank;
  getGeneralNews_30min;
});