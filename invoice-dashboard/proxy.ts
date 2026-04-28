import nextAuthMiddleware from "next-auth/middleware";

export const proxy = nextAuthMiddleware;
export default proxy;

export const config = {
  matcher: ["/dashboard/:path*"],
};
