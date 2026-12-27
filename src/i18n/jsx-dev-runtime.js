import { Fragment, jsx, jsxs } from './jsx-runtime.js'
export const jsxDEV = (type, props, key, isStatic) => (isStatic ? jsxs : jsx)(type, props, key)
export { Fragment }
