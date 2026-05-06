# 🚀 Portfolio — Rocketcandle API

Rocketcandle 서비스를 위한 **실시간 WebSocket 백엔드 서버**입니다.  
Node.js + Express 기반으로 구성되어 있으며, 클라이언트와 실시간 양방향 통신, 데이터 크롤링, 스케줄링, Firebase 연동 등의 기능을 제공합니다.


실제 운영하던 서비스였으나, 현재는 중단한 상태이며 아래는 실 서비스 운영 중 평균 페이지 통계 사진 입니다.
<img width="1550" height="458" alt="Screenshot 2026-05-06 093225" src="https://github.com/user-attachments/assets/3b81db55-c56a-4c44-8d30-9f44a1ba9766" />


---

## ⚙️ Tech Stack

| 분류 | 기술 |
|------|------|
| Runtime | Node.js (ESM) |
| Framework | Express 4.x |
| WebSocket | ws / websocket |
| Database | MySQL 2.x |
| Storage | Firebase 10.x |
| Scheduler | node-schedule |
| Logging | winston + daily-rotate-file |
| Crawling | axios + cheerio |

---

## 📁 프로젝트 구조

```
Portfolio-rocketcandle-api/
├── logger/        — winston 로그 설정
├── public/        — 정적 파일
├── routes/        — Express 라우터
├── socket/        — WebSocket 핸들러
├── utils/         — 유틸리티 함수
├── views/         — Pug 템플릿
├── app.js         — 앱 진입점
├── package.json
```

---

## 📦 주요 패키지

| 패키지 | 버전 | 용도 |
|--------|------|------|
| `express` | ~4.16.1 | HTTP 서버 프레임워크 |
| `ws` | ^8.16.0 | WebSocket 서버 |
| `websocket` | ^1.0.34 | WebSocket 클라이언트 |
| `firebase` | ^10.9.0 | Firebase SDK 연동 |
| `mysql` | ^2.18.1 | MySQL 데이터베이스 |
| `axios` | ^1.6.8 | HTTP 클라이언트 / 크롤링 |
| `cheerio` | ^1.0.0 | HTML 파싱 (서버사이드 jQuery) |
| `node-schedule` | ^2.1.1 | 크론 스케줄러 |
| `winston` | ^3.13.0 | 구조화 로그 |
| `winston-daily-rotate-file` | ^5.0.0 | 일별 로그 파일 로테이션 |
| `fast-xml-parser` | ^4.3.6 | XML 파싱 |
| `moment-timezone` | ^0.5.45 | 시간대 처리 |
| `dotenv` | ^16.4.5 | 환경 변수 관리 |
| `cors` | ^2.8.5 | CORS 정책 설정 |
| `pug` | 2.0.0-beta11 | 서버사이드 템플릿 엔진 |


## 📝 로그

`winston` + `winston-daily-rotate-file`을 사용하여 일별로 로그 파일이 자동 로테이션됩니다.  
로그 파일은 `logger/` 디렉토리 설정에 따라 저장됩니다.

---

## 🌐 Languages

![JavaScript](https://img.shields.io/badge/JavaScript-99.1%25-f1e05a?style=flat-square&logo=javascript&logoColor=black)

---

*Portfolio project by [Minhyuk Oh](https://github.com/oomm112)*
