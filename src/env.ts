import { from } from 'env-var';

const runtime = (
  globalThis as typeof globalThis & {
    REMS_SMART_CONFIG?: Record<string, string>;
  }
).REMS_SMART_CONFIG;

export const routerBasename = runtime
  ? runtime.REACT_APP_ROUTER_BASENAME
  : process.env.REACT_APP_ROUTER_BASENAME;
export default from(runtime ?? import.meta.env);
