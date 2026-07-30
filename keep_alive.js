const express = require("express");

const app = express();

app.get("/", (req, res) => {
  res.send("🎣 Auto-Fisher is alive.");
});

function keepAlive() {
  app.listen(3000, () => {
    console.log("[Axiom] Keep-alive server running on port 3000");
  });
}

module.exports = { keepAlive };
