import { connect } from "./database/connection.ts";
import { createApp } from "./app.ts";
const port = Number(process.env.PORT || 3000);
const db = await connect();
const server = createApp(db).listen(port, () =>
  console.log("Sweety at http://localhost:" + port),
);
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => server.close(() => db.close()));
