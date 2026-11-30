import {
  coreServices,
  createBackendPlugin,
} from '@backstage/backend-plugin-api';
import { catalogServiceRef } from '@backstage/plugin-catalog-node';

import { createRouter } from './router';
import { connect } from './sdk';

/** The Costfluent backend plugin: one read route the card calls, answered with the plugin's token. */
export const costfluentPlugin = createBackendPlugin({
  pluginId: 'costfluent',
  register(env) {
    env.registerInit({
      deps: {
        config: coreServices.rootConfig,
        httpRouter: coreServices.httpRouter,
        httpAuth: coreServices.httpAuth,
        cache: coreServices.cache,
        logger: coreServices.logger,
        catalog: catalogServiceRef,
      },
      async init({ config, httpRouter, httpAuth, cache, logger, catalog }) {
        const costfluent = await connect({
          token: config.getString('costfluent.token'),
          baseUrl: config.getOptionalString('costfluent.baseUrl'),
        });
        httpRouter.use(
          await createRouter({
            costfluent,
            catalog,
            httpAuth,
            cache,
            logger,
            now: () => new Date(),
          }),
        );
      },
    });
  },
});
