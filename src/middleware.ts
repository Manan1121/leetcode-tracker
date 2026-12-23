import { withAuth } from "next-auth/middleware";

export default withAuth({ pages: { signIn: "/login" }, callbacks: { authorized: ({ token }) => !!token } });

export const config = {
  matcher: ["/today/:path*", "/review/:path*", "/library/:path*", "/patterns/:path*", "/progress/:path*", "/mock/:path*", "/settings/:path*"],
};
