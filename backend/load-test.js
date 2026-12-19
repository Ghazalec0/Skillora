import http from 'k6/http';
import { check, sleep } from 'k6';
import environment from './src/config/environment.js';
import { HTTP_STATUS } from './src/config/constants.js';

export const options = {
  vus: 50,           
  duration: '15s',   
};

export default function () {
  const res = http.get(`http://localhost:${environment.port}`);
  
  check(res, {
    'is status 200': (r) => r.status ===  HTTP_STATUS.OK ,
  });

  sleep(1);
}