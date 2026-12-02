const mysql = require("mysql2");

const pool = mysql.createPool({
  host: "Localhost",
  user: "root",
  password: "Deepak@18",
  database: "library",
});

module.exports = pool.promise();
