'use strict';
// Tylko demo: token bez podpisu, bo „serwer” i użytkownik to ta sama karta przeglądarki.
module.exports = {
  sign: (payload) => Buffer.from(JSON.stringify(payload)).toString('hex'),
  verify: (token) => JSON.parse(Buffer.from(token, 'hex').toString()),
};
