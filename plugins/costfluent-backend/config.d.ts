export interface Config {
  /** The Costfluent backend plugin's settings. */
  costfluent: {
    /**
     * A Read only workspace token with View costs, View cost reports and View cost allocation. Every
     * portal user who can see an annotated entity sees its cost through it.
     * @visibility secret
     */
    token: string;
    /**
     * The Public API's address, the production API unless set; https only, or plain http to
     * localhost, because the token travels with every request.
     */
    baseUrl?: string;
  };
}
