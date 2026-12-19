import type { FastifyInstance } from "fastify";
import { expect } from "vitest";
import { buildBookmarkApp, type BuildBookmarkAppOptions } from "../app.js";

export interface TestAuthSession {
  readonly user: {
    readonly id: string;
    readonly email: string;
    readonly name: string;
    readonly createdAt: string;
    readonly passwordHash?: string;
  };
  readonly tokens: {
    readonly accessToken: string;
    readonly refreshToken: string;
    readonly tokenType: "Bearer";
    readonly expiresIn: number;
  };
}

export interface TestBookmarkItem {
  readonly id: string;
  readonly title: string;
  readonly url: string;
  readonly tags: readonly string[];
  readonly createdAt: string;
}

export interface TestAppTracker {
  readonly createApp: (options?: BuildBookmarkAppOptions) => FastifyInstance;
  readonly closeAll: () => Promise<void>;
}

/**
 * 创建测试应用追踪器：配合 afterEach(() => tracker.closeAll()) 自动回收所有 Fastify 实例，
 * 杜绝测试间状态残留与资源泄漏。
 */
export function createTestAppTracker(): TestAppTracker {
  const apps: FastifyInstance[] = [];
  return {
    createApp(options?: BuildBookmarkAppOptions): FastifyInstance {
      const app = buildBookmarkApp(options);
      apps.push(app);
      return app;
    },
    async closeAll(): Promise<void> {
      while (apps.length > 0) {
        const app = apps.pop();
        if (app !== undefined) {
          await app.close();
        }
      }
    },
  };
}

export function bearerHeader(accessToken: string): { authorization: string } {
  return { authorization: `Bearer ${accessToken}` };
}

export async function registerUserViaApi(
  app: FastifyInstance,
  input: { readonly email: string; readonly name: string; readonly password: string },
): Promise<TestAuthSession> {
  const res = await app.inject({
    method: "POST",
    url: "/api/auth/register",
    payload: input,
  });
  expect(res.statusCode).toBe(201);
  return res.json<TestAuthSession>();
}

export async function createBookmarkViaApi(
  app: FastifyInstance,
  accessToken: string,
  input: { readonly title: string; readonly url: string; readonly tags?: readonly string[] },
): Promise<TestBookmarkItem> {
  const res = await app.inject({
    method: "POST",
    url: "/api/bookmarks",
    headers: bearerHeader(accessToken),
    payload: input,
  });
  expect(res.statusCode).toBe(201);
  return res.json<TestBookmarkItem>();
}
