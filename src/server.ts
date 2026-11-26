import { app } from "./app.js";
import { config } from "./config.js";

// Localhost only: this project is not hardened for public access.
app.listen(config.port, "127.0.0.1", (error) => {
  if (error) throw error;
  console.log(`CodeArena API listening on http://127.0.0.1:${config.port}`);
});
