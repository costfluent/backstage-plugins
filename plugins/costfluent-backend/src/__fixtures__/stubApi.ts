import {
  annotationsPage,
  dailyPage,
  me,
  modelPages,
  reportData,
  segmentPages,
  summary,
} from './api';

export interface StubAnswer {
  status?: number;
  body: unknown;
}

/** An answer for one request, or undefined to fall through to the fixtures. */
export type StubRoute = (url: URL) => StubAnswer | undefined;

const REPORT_DATA = /^\/v1\/cost-reports\/([^/]+)\/data$/;

function page(url: URL): number {
  return Number(url.searchParams.get('page') ?? '1');
}

function pick<T>(pages: readonly T[], url: URL): T {
  const found = pages[page(url) - 1];
  if (found === undefined) {
    throw new Error(`no fixture page ${page(url)} for ${url.toString()}`);
  }
  return found;
}

/** The Public API as the fixtures answer it, each path by its own fixture. */
export function fixtureAnswer(url: URL): StubAnswer {
  switch (url.pathname) {
    case '/v1/me':
      return { body: me };
    case '/v1/costs/summary':
      return { body: summary };
    case '/v1/costs':
      return {
        body: url.searchParams.has('groupBy')
          ? pick(modelPages, url)
          : dailyPage,
      };
    case '/v1/segments':
      return { body: pick(segmentPages, url) };
    case '/v1/annotations':
      return { body: annotationsPage };
    default:
      if (REPORT_DATA.test(url.pathname)) {
        return { body: reportData };
      }
      return {
        status: 404,
        body: {
          type: 'about:blank',
          title: 'Not Found',
          status: 404,
          code: 'not_found',
          retryable: false,
        },
      };
  }
}

/**
 * A fetch that answers from the fixtures, or from `route` first, and records every URL it was sent,
 * standing in for the network under the real client.
 */
export function stubApi(route?: StubRoute) {
  const requests: URL[] = [];
  const fetch = async (input: Request): Promise<Response> => {
    const url = new URL(input.url);
    requests.push(url);
    const answer = route?.(url) ?? fixtureAnswer(url);
    const status = answer.status ?? 200;
    return new Response(JSON.stringify(answer.body), {
      status,
      headers: {
        'Content-Type':
          status >= 400 ? 'application/problem+json' : 'application/json',
        'X-Request-Id': 'req_stub',
      },
    });
  };
  return { fetch, requests };
}
