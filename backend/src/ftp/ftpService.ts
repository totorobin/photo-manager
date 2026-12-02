import { Client, FileInfo } from 'basic-ftp';
import { Readable } from 'stream';
import { withFtp, FtpCredentials } from './ftpClient';

const IMAGE_EXT = /\.(jpe?g|png|gif|webp|bmp|svg)$/i;

export interface Album {
  id: string;
  title: string;
  info: string;
  thumbnail: string | null;
  thumbnailThumb: string | null;
  images: string[];
  imageNames: string[];
  imageSizes: number[];
  thumbs: (string | null)[];
  hasThumbs: boolean;
  date: string | null;
  author: string | null;
  lieu: string | null;
}

export interface InfoMd {
  title: string;
  date: string;
  author: string;
  lieu: string;
  thumbnail: string;
  raw: string;
}

function parseInfoMd(raw: string, fallbackTitle: string): InfoMd {
  const src = raw.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const titleMatch = src.match(/^#\s+(.+)$/m);
  const dateMatch = src.match(/^-\s*\*\*Date\*\*\s*:\s*([^\n]+)$/im);
  const authorMatch = src.match(/^-\s*\*\*Auteur\*\*\s*:\s*([^\n]+)$/im);
  const lieuMatch = src.match(/^-\s*\*\*Lieu\*\*\s*:\s*([^\n]+)$/im);
  const thumbMatch = src.match(/^-\s*\*\*thumbnail\*\*\s*:\s*([^\n]*)$/im);
  return {
    title: titleMatch ? titleMatch[1].trim() : fallbackTitle,
    date: dateMatch ? dateMatch[1].trim() : '',
    author: authorMatch ? authorMatch[1].trim() : '',
    lieu: lieuMatch ? lieuMatch[1].trim() : '',
    thumbnail: thumbMatch ? thumbMatch[1].trim() : '',
    raw,
  };
}

export function serializeInfoMd(info: Omit<InfoMd, 'raw'>): string {
  return `# ${info.title}\n\n- **Date** : ${info.date}\n- **Auteur** : ${info.author}\n- **Lieu** : ${info.lieu}\n- **thumbnail** : ${info.thumbnail}\n\n`;
}

/** Downloads a file from FTP to a Buffer. */
async function downloadToBuffer(client: Client, remotePath: string): Promise<Buffer> {
  const chunks: Buffer[] = [];
  const writable = new (require('stream').Writable)({
    write(chunk: Buffer, _enc: string, cb: () => void) {
      chunks.push(chunk);
      cb();
    },
  });
  await client.downloadTo(writable, remotePath);
  return Buffer.concat(chunks);
}

/** Lists files in a directory, returns FileInfo[]. Returns [] if dir doesn't exist. */
async function listSafe(client: Client, path: string): Promise<FileInfo[]> {
  try {
    return await client.list(path);
  } catch {
    return [];
  }
}

async function scanAlbumsRecursive(
  client: Client,
  dirPath: string,
  baseUrl: string,
  prefix: string
): Promise<Album[]> {
  const entries = await listSafe(client, dirPath);
  const dirs = entries.filter((e) => e.isDirectory && e.name !== 'thumbs');

  const albums: Album[] = [];

  for (const dir of dirs) {
    const albumId = prefix ? `${prefix}/${dir.name}` : dir.name;
    const albumUrl = `/photos/${albumId}`;
    const albumPath = `${dirPath}/${dir.name}`;

    // Read _info.md (fallback to info.md)
    let infoRaw = '';
    try {
      const buf = await downloadToBuffer(client, `${albumPath}/_info.md`);
      infoRaw = buf.toString('utf-8');
    } catch {
      try {
        const buf = await downloadToBuffer(client, `${albumPath}/info.md`);
        infoRaw = buf.toString('utf-8');
      } catch {
        // Create default _info.md
        infoRaw = `# ${dir.name}\n\n- **Date** : \n- **Auteur** : \n- **Lieu** : \n- **thumbnail** : \n\n`;
        const readable = Readable.from([infoRaw]);
        try {
          await client.uploadFrom(readable, `${albumPath}/_info.md`);
        } catch {
          // ignore upload errors during scan
        }
      }
    }

    const parsed = parseInfoMd(infoRaw, dir.name);

    // List photos
    const albumFiles = await listSafe(client, albumPath);
    const thumbFiles = await listSafe(client, `${albumPath}/thumbs`);
    const thumbNames = new Set(thumbFiles.map((f) => f.name));
    const hasThumbs = thumbFiles.length > 0;

    const images: string[] = [];
    const imageNames: string[] = [];
    const imageSizes: number[] = [];
    const thumbs: (string | null)[] = [];

    for (const f of albumFiles) {
      if (!f.isDirectory && IMAGE_EXT.test(f.name)) {
        images.push(`${albumUrl}/${encodeURIComponent(f.name)}`);
        imageNames.push(f.name);
        imageSizes.push(f.size);
        thumbs.push(
          hasThumbs && thumbNames.has(f.name)
            ? `${albumUrl}/thumbs/${encodeURIComponent(f.name)}`
            : null
        );
      }
    }

    // Determine thumbnail
    let thumbnail: string | null = images[0] || null;
    if (parsed.thumbnail) {
      const idx = imageNames.indexOf(parsed.thumbnail);
      if (idx >= 0) thumbnail = images[idx];
    }

    // thumbnailThumb
    let thumbnailThumb: string | null = null;
    if (thumbnail) {
      const thumbIdx = images.indexOf(thumbnail);
      if (thumbIdx >= 0 && thumbs[thumbIdx] !== null) {
        thumbnailThumb = thumbs[thumbIdx];
      }
    }

    albums.push({
      id: albumId,
      title: parsed.title,
      info: infoRaw,
      thumbnail,
      thumbnailThumb,
      images,
      imageNames,
      imageSizes,
      thumbs,
      hasThumbs,
      date: parsed.date || null,
      author: parsed.author || null,
      lieu: parsed.lieu || null,
    });

    // Recurse
    const subAlbums = await scanAlbumsRecursive(client, albumPath, albumUrl, albumId);
    albums.push(...subAlbums);
  }

  return albums;
}

export async function listAlbums(creds: FtpCredentials): Promise<Album[]> {
  return withFtp(creds, (client) => scanAlbumsRecursive(client, '.', 'photos', ''));
}

export async function getInfo(creds: FtpCredentials, albumId: string): Promise<InfoMd> {
  return withFtp(creds, async (client) => {
    const albumPath = albumId.replace(/\//g, '/');
    let raw = '';
    try {
      const buf = await downloadToBuffer(client, `${albumPath}/_info.md`);
      raw = buf.toString('utf-8');
    } catch {
      try {
        const buf = await downloadToBuffer(client, `${albumPath}/info.md`);
        raw = buf.toString('utf-8');
      } catch {
        raw = `# ${albumId.split('/').pop()}\n\n- **Date** : \n- **Auteur** : \n- **Lieu** : \n- **thumbnail** : \n\n`;
      }
    }
    const name = albumId.split('/').pop() || albumId;
    return parseInfoMd(raw, name);
  });
}

export async function saveInfo(
  creds: FtpCredentials,
  albumId: string,
  info: Omit<InfoMd, 'raw'>
): Promise<void> {
  return withFtp(creds, async (client) => {
    const content = serializeInfoMd(info);
    const readable = Readable.from([content]);
    await client.uploadFrom(readable, `${albumId}/_info.md`);
  });
}

export async function uploadPhoto(
  creds: FtpCredentials,
  albumId: string,
  filename: string,
  buffer: Buffer
): Promise<string> {
  return withFtp(creds, async (client) => {
    const remotePath = `${albumId}/${filename}`;
    const readable = Readable.from([buffer]);
    await client.uploadFrom(readable, remotePath);
    return `/photos/${albumId}/${encodeURIComponent(filename)}`;
  });
}

export async function createAlbum(
  creds: FtpCredentials,
  parentId: string | null,
  name: string,
  title: string
): Promise<string> {
  return withFtp(creds, async (client) => {
    const albumId = parentId ? `${parentId}/${name}` : name;
    await client.ensureDir(albumId);
    // ensureDir changes CWD into the new dir — go back to root before uploading
    await client.cd(creds.root);
    const content = `# ${title}\n\n- **Date** : \n- **Auteur** : \n- **Lieu** : \n- **thumbnail** : \n\n`;
    const readable = Readable.from([content]);
    await client.uploadFrom(readable, `${albumId}/_info.md`);
    return albumId;
  });
}

export async function deletePhoto(
  creds: FtpCredentials,
  albumId: string,
  filename: string
): Promise<void> {
  return withFtp(creds, async (client) => {
    await client.remove(`${albumId}/${filename}`);
  });
}
