import express from "express";
import {db_sql} from "../config/sql.js";
import logger from "../logger/winstonLogger.js";

const router = express.Router();
const queryTag = '[Query]';

//user 회원가입 api
router.post('/reg', function(req, res){
  const {uid, name, nickname, email} = req.body;

  //유효성검사
  if(!uid){
    logger.error(queryTag, {message: '/user/reg 가입시 uid 누락'});
    return res.json({error: 1, message: 'uid cannot be empty'});
  }
  if(!name){
    logger.error(queryTag, {message: '/user/reg 가입시 name 누락'});
    return res.json({error: 2, message: 'name cannot be empty'});
  }
  if(!nickname){
    logger.error(queryTag, {message: '/user/reg 가입시 nickname 누락'});
    return res.json({error: 3, message: 'nickname cannot be empty'});
  }
  if(!email){
    logger.error(queryTag, {message: '/user/reg 가입시 email 누락'});
    return res.json({error: 4, message: 'email cannot be empty'});
  }

  logger.info('[User reg]',{message: `req User-Agent=> ${req.header('User-Agent')} /IP => ${req.header('host')}`});

  const queryData = 'insert into user(uid, name, nickname, email, regiDate) values(?, ?, ?, ?, ?)';
  db_sql.query(queryData, [uid, name, nickname, email, new Date()], (error, result) => {
    try {
      logger.info(queryTag, {message: '/user/reg 회원가입 => '+ JSON.stringify(req.body)});
      if(error) throw error;

      return res.json({error: 'success', message: 'Register user is successfull'});
    }catch (e){
      logger.error(queryTag, {message: '/user/reg 에러 : '+e.message});
      return res.json({error: 'SQL', message: 'db sql error'});
    }
  });
});

//유저 정보 업데이트 api
router.post('/update', function(req, res){
  const {uid, name, nickname, phone, country} = req.body;

  //유효성검사
  if(!uid){
    logger.error(queryTag, {message: '/user/update 정보수정시 uid 누락'});
    return res.json({error: 1, message: 'uid cannot be empty'});
  }
  if(!name){
    logger.error(queryTag, {message: '/user/update 정보수정시 name 누락'});
    return res.json({error: 2, message: 'name cannot be empty'});
  }
  if(!nickname){
    logger.error(queryTag, {message: '/user/update 정보수정시 nickname 누락'});
    return res.json({error: 3, message: 'nickname cannot be empty'});
  }

  let queryData = `update user set name = '${name}', nickname = '${nickname}'`;
  //phone, country 있을시
  if(phone){queryData += `, phone = '${phone}'`;}
  if(country){queryData += `, country = '${country}'`;}
  queryData += ` where uid = '${uid}'`;

  logger.info('[User update]',{message: `req User-Agent=> ${req.header('User-Agent')} /IP => ${req.header('host')}`});
  db_sql.query(queryData, (error, result) => {
    try {
      logger.info(queryTag, {message: '/user/update 정보수정 => '+ JSON.stringify(req.body)});
      if(error) throw error;

      return res.json({error: 'success', message: 'Update user info is successfull'});
    }catch (e){
      logger.error(queryTag, {message: '/user/update 에러 : '+e.message});
      return res.json({error: 'SQL', message: 'db sql error'});
    }
  });
});

//유저 정보 조회 api (uid or nickname 조회)
router.post('/info', function(req, res){
  const {uid, nickname} = req.body;

  //유효성검사
  if(!uid && !nickname){
    logger.error(queryTag, {message: '/user/info 정보조회시 uid 와 nickname 누락'});
    return res.json({error: 15, message: 'uid or nickname cannot be empty'});
  }
  //둘다있을시
  if(uid && nickname){
    logger.error(queryTag, {message: '/user/info 정보조회시 uid 와 nickname 전부존재'});
    return res.json({error: 15, message: 'uid and nickname cannot both not empty'});
  }

  logger.info('[User info]',{message: `req User-Agent=> ${req.header('User-Agent')} /IP => ${req.header('host')}`});

  let queryData = `select u.uid, u.name, u.nickname, u.phone, u.email, u.country, date_format(regiDate, '%Y-%m-%d') as regiDate , u.maxList, u.platform, IFNULL(SUM(d.view), 0) as view, IFNULL(SUM(d.like_cnt), 0) as like_cnt , (select count(*) as follower from follow_list where following = '${uid}') as follower, (select count(*) as following from follow_list where follower = '${uid}') as following from user u
  left join (select * from discuss where del = false) d on d.uid = u.uid where u.del = false`;
  //분기별 추가
  if(uid){queryData += ` and u.uid = '${uid}'`;}
  else{queryData += ` and u.nickname = '${nickname}'`;}

  db_sql.query(queryData, (error, result) => {
    try {
      logger.info(queryTag, {message: '/user/info 정보조회 => '+ JSON.stringify(req.body)});
      if(error) throw error;

      return res.json(result);
    }catch (e){
      logger.error(queryTag, {message: '/user/info 에러 : '+e.message});
      return res.json({error: 'SQL', message: 'db sql error'});
    }
  });
});

//유저 탈퇴 api
router.post('/remove', function(req, res){
  const {uid} = req.body;

  //유효성검사
  if(!uid){
    logger.error(queryTag, {message: '/user/remove 탈퇴시 uid 누락'});
    return res.json({error: 1, message: 'uid cannot be empty'});
  }

  logger.info('[User remove]',{message: `req User-Agent=> ${req.header('User-Agent')} /IP => ${req.header('host')}`});
  const queryData = `update user set del = true where uid = '${uid}'`;
  db_sql.query(queryData, (error) => {
    try {
      logger.info(queryTag, {message: '/user/remove 탈퇴 => '+ JSON.stringify(req.body)});
      if(error) throw error;

      return res.json({error: 'success', message:'정상적으로 탈퇴되었습니다'});
    }catch (e){
      logger.error(queryTag, {message: '/user/remove 에러 : '+e.message});
      return res.json({error: 'SQL', message: 'db sql error'});
    }
  });
});

//유저의 관심종목 조회 api
router.post('/mylist', function(req, res){
  const {uid} = req.body;

  //유효성검사
  if(!uid){
    logger.error(queryTag, {message: '/user/mylist 조회시 uid 누락'});
    return res.json({error: 1, message: 'uid cannot be empty'});
  }

  logger.info('[Mylist mylist]',{message: `req User-Agent=> ${req.header('User-Agent')} /IP => ${req.header('host')}`});
  const queryData = `select * from user_mylist where uid = '${uid}'`;
  db_sql.query(queryData, (error, result) => {
    try {
      logger.info(queryTag, {message: '/user/mylist 조회 => '+ JSON.stringify(req.body)});
      if(error) throw error;

      return res.json(result);
    }catch (e){
      logger.error(queryTag, {message: '/user/mylist 에러 : '+e.message});
      return res.json({error: 'SQL', message: 'db sql error'});
    }
  });
});

//유저 관심종목 추가 api
router.put('/mylist/add', function(req, res){
  const {uid, ticker, name} = req.body;

  //유효성검사
  if(!uid){
    logger.error(queryTag, {message: '/user/mylist/add 추가시 uid 누락'});
    return res.json({error: 1, message: 'uid cannot be empty'});
  }
  if(!ticker){
    logger.error(queryTag, {message: '/user/mylist/add 추가시 ticker 누락'});
    return res.json({error: 5, message: 'ticker cannot be empty'});
  }
  if(!name){
    logger.error(queryTag, {message: '/user/mylist/add 추가시 ticker name 누락'});
    return res.json({error: 6, message: 'name cannot be empty'});
  }

  logger.info('[Mylist add]',{message: `req User-Agent=> ${req.header('User-Agent')} /IP => ${req.header('host')}`});

  //중복 체크
  const chkDupQuery = `select count(*) as count from user_mylist where uid = '${uid}' and ticker = '${ticker}'`;
  db_sql.query(chkDupQuery, (error, result) => {
    try {
      if(error) throw error;
      logger.info(queryTag, {message: '/user/mylist/add 중복체크 :'+ !!result[0].count});
      const isDupplicate = !!result[0].count;
      if(isDupplicate) return res.json({error:'Dupplicate', message:'Already registered in mylist'});

      //중복아닌경우에 추가  (maxlist에 따라서 추가 쿼리 추가필요함)
      const maxQuery = `select (u.maxList - m.count) as count from user u inner join (select count(*) as count, uid from user_mylist where uid = '${uid}') m on m.uid = u.uid where u.uid = '${uid}'`;

      db_sql.query(maxQuery, (error, result) => {
        try {
          logger.info(queryTag, {message: '/user/mylist/add maxlist체크 => '+ !result[0].count});
          const isMax = !result[0].count;
          if(isMax) return res.json({error:'Over', message:'overflow Mylist'});

          if(error) throw error;
          const queryData = `insert into user_mylist(uid, name, sec, news, ticker) values(?, ?, ?, ?, ?)`;
          db_sql.query(queryData,[uid, name, false, false, ticker], (error) => {
            try {
              logger.info(queryTag, {message: '/user/mylist/add result => '+JSON.stringify(req.body)});

              if(error) throw error;
              return res.json({error:"success", message:"Add item in mylist is successfull"});
            }catch (e){
              logger.error(queryTag, {message: '/user/mylist/add 에러 : '+e.message});
              return res.json({error: 'SQL', message: 'db sql error'});
            }
          });
        }catch (e){
          logger.error(queryTag, {message: '/user/mylist/add 에러 : '+e.message});
          return res.json({error: 'SQL', message: 'db sql error'});
        }
      });

    }catch (e){
      logger.error(queryTag, {message: '/user/mylist/add 에러 : '+e.message});
      return res.json({error: 'SQL', message: 'db sql error'});
    }
  });
});

//유저 관심종목 제거 api
router.delete('/mylist/remove', function(req, res){
  const {uid, ticker} = req.body;

  //유효성검사
  if(!uid){
    logger.error(queryTag, {message: '/user/mylist/remove 삭제시 uid 누락'});
    return res.json({error: 1, message: 'uid cannot be empty'});
  }
  if(!ticker){
    logger.error(queryTag, {message: '/user/mylist/remove 삭제시 uid 누락'});
    return res.json({error: 5, message: 'ticker cannot be empty'});
  }

  logger.info('[Mylist remove]',{message: `req User-Agent=> ${req.header('User-Agent')} /IP => ${req.header('host')}`});
  const queryData = `delete from user_mylist where uid = '${uid}' and ticker = '${ticker}'`;
  db_sql.query(queryData, (error) => {
    try {
      logger.info(queryTag, {message: '/user/mylist/remvoe 삭제 => '+ JSON.stringify(req.body)});

      if(error) throw error;
      return res.json({error: 'success', message: 'Remove mylist successfull'});
    }catch (e){
      logger.error(queryTag, {message: '/user/mylist/remove 에러 : '+e.message});
      return res.json({error: 'SQL', message: 'db sql error'});
    }
  });
});

router.put('/mylist/edit', function(req, res){
  const {uid, ticker, sec, news} = req.body;

  //유효성검사
  if(!uid){
    logger.error(queryTag, {message: '/user/mylist/edit 수정시 uid 누락'});
    return res.json({error: 1, message: 'uid cannot be empty'});
  }
  if(!ticker){
    logger.error(queryTag, {message: '/user/mylist/edit 수정시 uid 누락'});
    return res.json({error: 5, message: 'ticker cannot be empty'});
  }
  if(sec === null || sec === undefined){
    logger.error(queryTag, {message: '/user/mylist/edit 수정시 uid 누락'});
    return res.json({error: 7, message: 'sec cannot be empty'});
  }
  if(news === null || news === undefined){
    logger.error(queryTag, {message: '/user/mylist/edit 수정시 news 누락'});
    return res.json({error: 8, message: 'news cannot be empty'});
  }

  logger.info('[Mylist edit]',{message: `req User-Agent=> ${req.header('User-Agent')} /IP => ${req.header('host')}`});
  const queryData = `update user_mylist set news = ${news}, sec = ${sec} where uid = '${uid}' and ticker = '${ticker}'`;
  db_sql.query(queryData, (error, result) => {
    try {
      logger.info(queryTag, {message: '/user/mylist/edit 수정 => '+ JSON.stringify(req.body)});

      if(error) throw error;
      return res.json({error:'success',message:'Edit mylist successfull'});
    }catch (e){
      logger.error(queryTag, {message: '/user/mylist/edit 에러 : '+e.message});
      return res.json({error: 'SQL', message: 'db sql error'});
    }
  });
});

export default router;
