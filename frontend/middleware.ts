import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function middleware(request: NextRequest) {
  // Verificar se está acessando rotas protegidas do dashboard
  if (request.nextUrl.pathname.startsWith('/dashboard')) {
    // Em produção, você verificaria um JWT ou sessão
    // Para demo, vamos permitir acesso direto
    return NextResponse.next();
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/dashboard/:path*']
};
