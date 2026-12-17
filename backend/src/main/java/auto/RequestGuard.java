package auto;

import jakarta.servlet.*;
import jakarta.servlet.http.*;
import java.io.IOException;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

@Component
class RequestGuard extends OncePerRequestFilter {
    private long window;
    private int attempts;
    private synchronized boolean limited(){
        long now=System.currentTimeMillis();
        if(now-window>60000){window=now; attempts=0;}
        return ++attempts>30;
    }
    protected void doFilterInternal(HttpServletRequest req,HttpServletResponse res,FilterChain chain)throws IOException,ServletException{
        res.setHeader("X-Content-Type-Options","nosniff");
        res.setHeader("Cache-Control","no-store");
        res.setHeader("Content-Security-Policy","default-src 'none'; frame-ancestors 'none'");
        if(req.getMethod().equals("POST")){
            if(!"1".equals(req.getHeader("X-AutoStream")) || "cross-site".equals(req.getHeader("Sec-Fetch-Site"))){
                res.sendError(403);return;
            }
            if(req.getRequestURI().matches("/api/(login|register).*") && limited()){res.sendError(429);return;}
        }
        chain.doFilter(req,res);
    }
}
