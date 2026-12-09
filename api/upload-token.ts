import type { VercelRequest, VercelResponse } from '@vercel/node';
import { handleUpload, type HandleUploadBody } from '@vercel/blob/client';
import { applySecurityHeaders, isAllowedOrigin, verifyAdminRequest } from './_auth';

const SAFE_UPLOAD_PATH_RE = /^media\/Chapter[1-3]_[A-Za-z]+\/Section\d{2}\/[a-zA-Z0-9._-]{1,96}$/;
const MAX_UPLOAD_BYTES = 120 * 1024 * 1024;

export default async function handler(req: VercelRequest, res: VercelResponse) {
  applySecurityHeaders(res);

  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }
  if (!isAllowedOrigin(req)) {
    return res.status(403).json({ error: 'Forbidden origin' });
  }

  try {
    const body = req.body as HandleUploadBody;
    if (!body || typeof body !== 'object') {
      return res.status(400).json({ error: 'Invalid request body' });
    }

    const jsonResponse = await handleUpload({
      body,
      request: req,
      onBeforeGenerateToken: async (pathname) => {
        const admin = await verifyAdminRequest(req);
        if (!admin) {
          throw new Error('UNAUTHORIZED');
        }
        if (!pathname || pathname.includes('..') || !SAFE_UPLOAD_PATH_RE.test(pathname)) {
          throw new Error('INVALID_PATHNAME');
        }
        return {
          allowedContentTypes: [
            'image/jpeg',
            'image/png',
            'image/webp',
            'image/gif',
            'video/mp4',
            'video/webm',
            'video/quicktime',
          ],
          maximumSizeInBytes: MAX_UPLOAD_BYTES,
          addRandomSuffix: true,
          tokenPayload: JSON.stringify({ uploadedBy: admin.email }),
        };
      },
      onUploadCompleted: async ({ blob }) => {
        console.info('[upload-token] completed:', blob.pathname);
      },
    });

    return res.status(200).json(jsonResponse);
  } catch (err) {
    const code = err instanceof Error ? err.message : '';
    if (code === 'UNAUTHORIZED') {
      return res.status(401).json({ error: 'Unauthorized' });
    }
    if (code === 'INVALID_PATHNAME') {
      return res.status(400).json({ error: 'Invalid upload path' });
    }
    console.error('[upload-token] failed:', code || 'unknown');
    return res.status(400).json({ error: 'Upload token request rejected' });
  }
}
