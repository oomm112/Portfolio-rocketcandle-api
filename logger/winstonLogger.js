import winston, {format} from 'winston';
import winstonDaily from 'winston-daily-rotate-file';

const {combine, timestamp, label, printf} = winston.format;

const logDir = `${process.cwd()}/logs`;  //로그파일 저장경로 /logs

//로그파일 포맷형식
const logFormat = printf(({level, message, label, timestamp}) => {
    return `${timestamp}-${level} [${label}] ${message}`
});

/*
 * Log Level
 * error: 0, warn: 1, info: 2, http: 3, verbose: 4, debug: 5, silly: 6
 */
const logger = winston.createLogger({
    format: combine(
        timestamp({format : 'YYYY-MM-DD hh:mm:ss'}),
        label({label : 'RocketCandle WebSocket'}),
        format.colorize(),
        format.simple(),
        logFormat
    ),
    //실제 로그 어떻게 기록할지
    transports: [
        new (winston.transports.Console)({
           level: 'info',
           colorize: true,
           prettyPrint: true
        }),
        new winstonDaily({
            level: 'info',   //info
            datePattern: 'YYYY-MM-DD',   //file date format
            dirname: logDir, //file dir
            filename: `%DATE%.log`, //file name
            maxFiles: 30,   //최든 몇일치 로그 파일 남김
            zippedArchive: true,
        }),
        new winstonDaily({
            level: 'error',   //error
            datePattern: 'YYYY-MM-DD',   //file date format
            dirname: `${logDir}/error`, //file dir
            filename: `%DATE%.error.log`, //file name
            maxFiles: 30,   //최든 몇일치 로그 파일 남김
            zippedArchive: true,
        }),
    ],
});

export default logger;