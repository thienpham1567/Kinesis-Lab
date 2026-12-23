/** Where this browser keeps the owner's code for the private store, once entered on the Vietsub page. */
export const CODE_KEY = "vietsub-code";
/** Header values are ASCII only, so the code goes percent-encoded. */
export const codeHeader = (code: string) => ({ "x-vietsub-code": encodeURIComponent(code) });
