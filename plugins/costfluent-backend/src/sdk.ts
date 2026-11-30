import type * as CostfluentSdk from '@costfluent/sdk';

type Sdk = typeof CostfluentSdk;

/** The Public API client and the two SDK functions the plugin uses with it. */
export interface Costfluent {
  client: CostfluentSdk.CostfluentClient;
  paginate: Sdk['paginate'];
  CostfluentError: Sdk['CostfluentError'];
}

/**
 * A client for the Public API. The SDK ships as an ES module only, which this CommonJS package can
 * load through `import()` alone: a static import compiles to a `require` the SDK's exports refuse.
 */
export async function connect(
  options: CostfluentSdk.ClientOptions,
): Promise<Costfluent> {
  const sdk = await import('@costfluent/sdk');
  return {
    client: sdk.createClient(options),
    paginate: sdk.paginate,
    CostfluentError: sdk.CostfluentError,
  };
}
