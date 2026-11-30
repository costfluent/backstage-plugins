# Costfluent for Backstage

A service's cloud cost on its page in your Backstage portal: the last 30 days and the change against
the 30 days before, a daily chart, the AI models whose cost moved most, the owning team, unit cost
and the latest note, with a link into Costfluent. Every figure is the Costfluent Public API's own.

| Package                                                              | What it is                                                                                  |
| -------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| [`@costfluent/backstage-plugin`](plugins/costfluent)                 | The card on an entity's overview page, for apps on the new and the legacy frontend system.  |
| [`@costfluent/backstage-plugin-backend`](plugins/costfluent-backend) | The backend plugin. It holds your Costfluent token and answers one read per catalog entity. |

The full guide is at https://docs.costfluent.com/developers/backstage.

## How it works

The backend plugin reads the entity from your catalog with the signed-in user's own credentials,
so your catalog's permissions decide who sees an entity's cost. It takes the scope from exactly one
annotation in the entity's catalog file and reads only that scope with its token. Nothing in a
request can point it anywhere else, and it never writes to Costfluent.

| Annotation                      | Scope                                                                                          | Example                      |
| ------------------------------- | ---------------------------------------------------------------------------------------------- | ---------------------------- |
| `costfluent.com/segment-id`     | A segment: the cost your allocation rules assign to it, with its team, product and cost centre | `seg_AbCdEfGhIjKlMnOpQrStUv` |
| `costfluent.com/tag`            | The cost carrying a tag, written `key=value`                                                   | `service=payments`           |
| `costfluent.com/cost-report-id` | A saved cost report, over its own window, with its unit cost and latest note                   | `crp_AbCdEfGhIjKlMnOpQrStUv` |

```yaml
apiVersion: backstage.io/v1alpha1
kind: Component
metadata:
  name: payments
  annotations:
    costfluent.com/segment-id: seg_AbCdEfGhIjKlMnOpQrStUv
```

Answers are cached for an hour per entity, the shortest schedule a connection syncs on.

## Install the backend plugin

1. In Costfluent, create a **Read only** workspace token with **View costs**, **View cost reports**
   and **View cost allocation**. The plugin calls nothing else, and every portal user who can see an
   annotated entity sees its cost through this token.
2. Add the package to your backend:

   ```sh
   yarn --cwd packages/backend add @costfluent/backstage-plugin-backend
   ```

3. Register it in `packages/backend/src/index.ts`:

   ```js
   backend.add(import('@costfluent/backstage-plugin-backend'));
   ```

4. Configure the token in `app-config.yaml`:

   ```yaml
   costfluent:
     token: ${COSTFLUENT_API_TOKEN}
   ```

## Add the card

```sh
yarn --cwd packages/app add @costfluent/backstage-plugin
```

On the new frontend system, add the plugin to your app; the card shows on the overview of every
entity with a Costfluent annotation:

```js
import costfluentPlugin from '@costfluent/backstage-plugin/alpha';

export default createApp({ features: [costfluentPlugin] });
```

On the legacy frontend system, place the card in `packages/app/src/components/catalog/EntityPage.tsx`:

```tsx
import {
  EntityCostfluentCard,
  isCostfluentAvailable,
} from '@costfluent/backstage-plugin';

<EntitySwitch>
  <EntitySwitch.Case if={isCostfluentAvailable}>
    <Grid item md={6}>
      <EntityCostfluentCard />
    </Grid>
  </EntitySwitch.Case>
</EntitySwitch>;
```

The card speaks English and German, following the app's language, and shows each amount in its own
currency. A segment or tag shows the last 30 days against the 30 before, comparing only the days whose
cost has settled, as Costfluent's own summary does, with the AI models that moved most; a saved report shows its own window, its unit cost and its latest note.

## Develop

```sh
npm ci
npm run tsc
npm run lint
npm test
npm run build
```

## License

Apache-2.0
