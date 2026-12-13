export const API_ORIGIN = "http://127.0.0.1:5030";
export const DEADLINES_URL = `${API_ORIGIN}/api/deadlines`;
export const MODULES_URL = `${API_ORIGIN}/api/modules`;

export function waitForApiResponse(page, url, method = "GET") {
  return page.waitForResponse((response) =>
    response.url() === url && response.request().method() === method,
  );
}

// Replace only the deadline list returned by GET /api/deadlines for this page.
// The request still reaches the real backend, so its status, CORS headers and
// response shape are kept; the shared in-memory backend data is never changed.
export async function mockDeadlineList(page, deadlines) {
  await page.route(DEADLINES_URL, async (route) => {
    if (route.request().method() !== "GET") return route.fallback();
    const response = await route.fetch();
    const body = await response.json();
    await route.fulfill({
      response,
      json: { ...body, count: deadlines.length, deadlines },
    });
  });
}
