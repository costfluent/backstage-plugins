# @costfluent/backstage-plugin-backend

The Costfluent backend plugin for Backstage. It holds a Costfluent token and answers one read per
catalog entity for the [`@costfluent/backstage-plugin`](https://www.npmjs.com/package/@costfluent/backstage-plugin)
card: the entity's cost from the Costfluent Public API, scoped by the entity's own annotation and
read with the signed-in user's catalog permissions.

```sh
yarn --cwd packages/backend add @costfluent/backstage-plugin-backend
```

```js
// packages/backend/src/index.ts
backend.add(import('@costfluent/backstage-plugin-backend'));
```

```yaml
# app-config.yaml
costfluent:
  token: ${COSTFLUENT_API_TOKEN}
```

The guide, with the token to create and the annotations, is at
https://docs.costfluent.com/developers/backstage.
