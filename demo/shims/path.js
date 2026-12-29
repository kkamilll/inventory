'use strict';
const join = (...parts) => '/' + parts.join('/').split('/').filter((x) => x && x !== '.' && x !== '..').join('/');
module.exports = { join, resolve: join };
