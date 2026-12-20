import { AsyncLocalStorage } from "node:async_hooks";

export interface RequestContext {
  readonly requestId: string;
  readonly method: string;
  readonly path: string;
}

const requestContextStorage = new AsyncLocalStorage<RequestContext>();

/**
 * 在请求入口绑定 AsyncLocalStorage 异步上下文。
 * 整条 async/await 链路中的 Service / Interceptor / Filter 无需传参即可读取当前 traceId。
 */
export function runWithRequestContext<T>(context: RequestContext, fn: () => T): T {
  return requestContextStorage.run(context, fn);
}

export function getRequestContext(): RequestContext | undefined {
  return requestContextStorage.getStore();
}

export function getCurrentRequestId(): string {
  return requestContextStorage.getStore()?.requestId ?? "no-request-context";
}
