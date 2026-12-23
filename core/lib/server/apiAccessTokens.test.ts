// @vitest-environment node

import type { ApiAccessTokensId, CommunitiesId } from "db/public"

import { describe, expect, it, vi } from "vitest"

const cachedToken = vi.hoisted(() => ({ value: {} as Record<string, unknown> }))

vi.mock("~/kysely/database", () => {
	const chain: any = new Proxy(() => chain, { get: () => chain, apply: () => chain })
	return { db: chain, pool: {} }
})

vi.mock("./cache/autoRevalidate", () => ({ autoRevalidate: (qb: unknown) => qb }))

vi.mock("./cache/autoCache", () => {
	const qb: any = new Proxy(() => qb, { get: () => qb, apply: () => qb })
	return {
		autoCache: () => ({
			qb,
			executeTakeFirstOrThrow: async () => cachedToken.value,
		}),
	}
})

const { isTokenExpired, validateApiAccessToken } = await import("./apiAccessTokens")

const communityId = "c0000000-0000-4000-8000-000000000000" as CommunitiesId
const tokenId = "a0000000-0000-4000-8000-000000000000" as ApiAccessTokensId

describe("isTokenExpired", () => {
	const now = new Date("2026-12-23T12:00:00Z")

	it("handles Dates and the strings a cache hit returns", () => {
		expect(isTokenExpired(new Date("2025-07-22T00:00:00Z"), now)).toBe(true)
		expect(isTokenExpired("2025-07-22T00:00:00.000Z", now)).toBe(true)
		expect(isTokenExpired("2027-01-01T00:00:00.000Z", now)).toBe(false)
	})

	it("treats an unparseable expiration as expired", () => {
		expect(isTokenExpired("not a date", now)).toBe(true)
	})
})

describe("validateApiAccessToken", () => {
	it("rejects an expired token whose expiration came back from the cache as a string", async () => {
		cachedToken.value = {
			id: tokenId,
			name: "test",
			token: "secret",
			expiration: "2025-07-22T00:00:00.000Z",
			communityId,
			isSiteBuilderToken: false,
			permissions: [],
			issuedBy: null,
		}

		await expect(validateApiAccessToken(`${tokenId}.secret`, communityId)).rejects.toThrow(
			"Expired token"
		)
	})
})
