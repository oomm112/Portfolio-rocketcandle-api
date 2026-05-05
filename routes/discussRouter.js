import express from "express";
import {db_sql} from "../config/sql.js";
import logger from "../logger/winstonLogger.js";

const router = express.Router();
const queryTag = '[Query]';

router.get('/like', function(req, res){
  const index = req.query?.index;
  const queryData = `update discuss set like_cnt = like_cnt + 1 where \`index\` = ${index}`;

  logger.info('[Disscuss like]',{message: `req User-Agent=> ${req.header('User-Agent')} /IP => ${req.header('host')}`});
  db_sql.query(queryData,(error, result, fields) => {
    try {
      if(error) throw error;
      res.json(result);
      logger.info(queryTag, {message: '/discuss/like result => '+JSON.stringify(result)});
    }catch (e){
      logger.error(queryTag, {message: '/discuss/like 에러 : '+e.message});
    }
  });
});

router.get('/remove', function(req, res){
  const index = req.query?.index;
  const queryData = `update discuss set del = true where \`index\` = ${index}`;

  logger.info('[Disscuss remove]',{message: `req User-Agent=> ${req.header('User-Agent')} /IP => ${req.header('host')}`});
  db_sql.query(queryData,(error, result, fields) => {
    try {
      if(error) throw error;
      res.json(result);
      logger.info(queryTag, {message: '/discuss/remove result => '+JSON.stringify(result)});
    }catch (e){
      logger.error(queryTag, {message: '/discuss/remove 에러 : '+e.message});
    }
  });
});

router.get('/remove/reply', function(req, res){
  const index = req.query?.index;
  const queryData = `update discuss_reply set del = true where \`index\` = ${index}`;
  db_sql.query(queryData,(error, result, fields) => {
    try {
      if(error) throw error;
      res.json(result);
      logger.info(queryTag, {message: '/discuss/remove/reply result => '+JSON.stringify(result)});
    }catch (e){
      logger.error(queryTag, {message: '/discuss/remove/reply 에러 : '+e.message});
    }
  });
});

router.post('/post', function(req, res){
  const {uid, text} = req.body;
  const queryData = `insert into discuss(uid, date, del, like_cnt, view, warn, text) values(?, ?, ?, ?, ?, ?, ?)`;

  logger.info('[Disscuss post]',{message: `req User-Agent=> ${req.header('User-Agent')} /IP => ${req.header('host')}`});
  db_sql.query(queryData, [uid, new Date(), false, 0, 0, 0, text],(error, result, fields) => {
    try {
      if(error) throw error;
      res.json(result);
      logger.info(queryTag, {message: '/discuss/post result => '+JSON.stringify(result)});
    }catch (e){
      logger.error(queryTag, {message: '/discuss/post 에러 : '+e.message});
    }
  });
});

router.post('/update', function(req, res){
  const {index, text} = req.body;
  const queryData = `update discuss set text = ${text} where index = ${index}`;

  logger.info('[Disscuss update]',{message: `req User-Agent=> ${req.header('User-Agent')} /IP => ${req.header('host')}`});
  db_sql.query(queryData, [uid, new Date(), false, 0, 0, 0, text],(error, result, fields) => {
    try {
      if(error) throw error;
      res.json(result);
      logger.info(queryTag, {message: '/discuss/update result => '+JSON.stringify(result)});
    }catch (e){
      logger.error(queryTag, {message: '/discuss/update 에러 : '+e.message});
    }
  });
});

router.post('/post/reply', function(req, res){
  const {index, uid, text} = req.body;
  const queryData = `insert into discuss_reply(link, uid, date, del, like_cnt, warn, text) values(?, ?, ?, ?, ?, ?, ?)`;

  logger.info('[Disscuss post/reply]',{message: `req User-Agent=> ${req.header('User-Agent')} /IP => ${req.header('host')}`});
  db_sql.query(queryData, [index, uid, new Date(), false, 0, 0, text],(error, result, fields) => {
    try {
      if(error) throw error;
      res.json(result);
      logger.info(queryTag, {message: '/discuss/post/reply result => '+JSON.stringify(result)});
    }catch (e){
      logger.error(queryTag, {message: '/discuss/post/reply 에러 : '+e.message});
    }
  });
});

router.get('/view', function(req, res){
  const index = req.query?.index;

  logger.info('[Disscuss view]',{message: `req User-Agent=> ${req.header('User-Agent')} /IP => ${req.header('host')}`});
  const queryData = `update discuss set view = view + 1 where \`index\` = ${index}`;
  db_sql.query(queryData,(error, result, fields) => {
    try {
      if(error) throw error;
      res.json(result);
      logger.info(queryTag, {message: '/discuss/view result => '+JSON.stringify(result)});
    }catch (e){
      logger.error(queryTag, {message: '/discuss/view 에러 : '+e.message});
    }
  });
});

router.get('/list/reply', function(req, res){
  const index = req.query.index;
  const queryData = `select u.nickname as nickname, date_format(d.date, '%Y-%m-%d %H:%i') as date, d.uid, d.index, d.like_cnt, d.warn, d.text from discuss_reply d inner join user u on u.uid = d.uid where d.del = false and d.link = ${index}`


  logger.info('[Disscuss reply]',{message: `req User-Agent=> ${req.header('User-Agent')} /IP => ${req.header('host')}`});
  db_sql.query(queryData, (error, result, fields) => {
    try {
      if(error) throw error;
      res.json(result);
      logger.info(queryTag, {message: '/discuss/list/reply result => '+ result.length});
    }catch (e){
      logger.error(queryTag, {message: '/discuss/list/reply 에러 : '+e.message});
    }
  });
});

router.get('/warn', function(req, res){
  try {
    const index = req.query?.index;
    const queryData = `update discuss set warn = warn + 1 where \`index\` = ${index}`;

    logger.info('[Disscuss warn]',{message: `req User-Agent=> ${req.header('User-Agent')} /IP => ${req.header('host')}`});
    db_sql.query(queryData, (error, result, fields) => {
      try {
        if(error) throw error;
        res.json(result);
        logger.info(queryTag, {message: '/discuss/warn result => '+JSON.stringify(result)});
      }catch (e){
        logger.error(queryTag, {message: '/discuss/warn 에러 : '+e.message});
      }
    });
  }catch (e){
    logger.error('[API] /disscuss/warn', {message: 'API 오류 =>'+e.message});
  }
});

router.get('/list', function(req, res){
  let queryData = 'select u.nickname as nickname, date_format(d.date, \'%Y-%m-%d %H:%i\') as date, d.uid, d.index, d.like_cnt, d.view, d.warn, d.text,  (select count(*) from discuss_reply where del = false and link = d.index) as reply_cnt from discuss d inner join user u on u.uid = d.uid left join discuss_reply dr on dr.link = d.index where d.del = false ';

  //filter 및 키워드 있을시
  const filter = req.query?.filter;
  const keyword = req.query?.keyword;
  if(filter === 'text' && keyword){
    queryData += `and d.text LIKE '%${keyword}%' `;
  }
  if(filter === 'nickname' && keyword){
    queryData += `and u.nickname LIKE '%${keyword}%' `;
  }

  //sorttype 있을시
  const sortType = req.query?.sortType;
  if(sortType === 'view'){
    queryData += "order by view desc";
  }else{
    queryData += "order by date desc";
  }

  //paging
  const page = req.query?.page;
  const limit = req.query?.limit;

  queryData += ` limit ${limit} offset ${(page-1)*limit}`;

  logger.info('[Disscuss list]',{message: `req User-Agent=> ${req.header('User-Agent')} /IP => ${req.header('host')}`});

  db_sql.query(queryData, (error, result, fields) => {
    try {
      if(error) throw error;
      res.json(result);
      logger.info(queryTag, {message: '/discuss/list result => '+result.length+' params => '+sortType +'/'+filter+'/'+keyword});
    }catch (e){
      logger.error(queryTag, {message: '/discuss/list 에러 : '+e.message});
    }
  });
});

router.get('/:index', function(req, res){
  const {index} = req.params;

  logger.info('[Disscuss detail]',{message: `req User-Agent=> ${req.header('User-Agent')} /IP => ${req.header('host')}`});
  const queryData = "select u.nickname as nickname, date_format(d.date, \'%Y-%m-%d %H:%i\') as date, d.uid, d.index, d.like_cnt, d.view, d.warn, d.text from discuss d inner join user u on u.uid = d.uid where d.del = false and d.index ="+index;
  db_sql.query(queryData, (error, result, fields) => {
    try {
      if(error) throw error;
      res.json(result);
      logger.info(queryTag, {message: '/discuss/:index result => '+JSON.stringify(result)});
    }catch (e){
      logger.error(queryTag, {message: '/discuss/:index 에러 : '+e.message});
    }
  });
});

export default router;
