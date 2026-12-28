import app from "./app";
import { env } from "./shared/config/env";

app.listen(env.PORT, () => {
  console.log(`D'Up Backend rodando em http://localhost:${env.PORT}`);
});