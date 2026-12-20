import { Global, Module } from "@nestjs/common";
import { CACHE_STORE } from "./cache.types.js";
import { InMemoryCacheStore } from "./in-memory-cache.store.js";

@Global()
@Module({
  providers: [
    InMemoryCacheStore,
    {
      provide: CACHE_STORE,
      useExisting: InMemoryCacheStore,
    },
  ],
  exports: [CACHE_STORE, InMemoryCacheStore],
})
export class CacheModule {}
