import express from "express";
import dotenv from "dotenv";
import Connection from "./db/connection.js";


dotenv.config();
Connection()

const app = express();
const port = process.env.PORT || 3000;

app.listen(port, () => {
  console.log(`Listening on port ${port}`);
});
