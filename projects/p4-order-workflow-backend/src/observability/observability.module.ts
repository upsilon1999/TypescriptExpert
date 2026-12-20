import { Global, Module } from "@nestjs/common";
import { parseEnv } from "../config/env.js";
import {
  AppLoggerService,
  LOGGER_DESTINATION,
  LOGGER_LEVEL,
} from "./app-logger.service.js";

@Global()
@Module({
  providers: [
    {
      provide: LOGGER_DESTINATION,
      useValue: undefined,
    },
    {
      provide: LOGGER_LEVEL,
      useFactory: () => {
        const rawLevel = process.env["LOG_LEVEL"];
        if (rawLevel !== undefined) {
          return parseEnv().LOG_LEVEL;
        }
        return undefined;
      },
    },
    AppLoggerService,
  ],
  exports: [AppLoggerService, LOGGER_DESTINATION, LOGGER_LEVEL],
})
export class ObservabilityModule {}
