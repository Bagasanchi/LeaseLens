import { requireUser } from "@/lib/auth";
import { spawn } from "node:child_process";
import path from "node:path";
import { maskPII } from "@/lib/mask";

export async function POST(req: Request) {
  const auth = await requireUser(req);
  if (!auth.ok) return auth.response;
  try {
    if (process.env.VERCEL) {
      // Preserve the upload body and use the visitor's current deployment origin.
      return new Response(null, {status:307, headers:{Location:"/api/extract","Cache-Control":"no-store"}});
    }
    const bytes = Buffer.from(await req.arrayBuffer());
    if (bytes.length > 4000000) return Response.json({error:"Maximum file size is 4 MB."},{status:413});
    const text = await new Promise<string>((resolve,reject) => {
        const proc = spawn("python",[path.join(process.cwd(),"api","extract.py")],{timeout:30000});
        const chunks: Buffer[] = [];
        proc.stdout.on("data", chunk => chunks.push(chunk));
        proc.on("error",reject);
        proc.stdin.on("error",reject);
        proc.on("close",code => code === 0 ? resolve(Buffer.concat(chunks).toString("utf8")) : reject(new Error()));
        proc.stdin.end(bytes);
      });
    return Response.json({text:maskPII(text).maskedText});
  } catch {
    return Response.json({error:"Файлыг уншиж чадсангүй. Тексттэй PDF эсвэл DOCX оруулна уу. Скан PDF-д OCR шаардлагатай."},{status:422});
  }
}

