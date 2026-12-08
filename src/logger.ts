export type LogLevel = 'info' | 'ok' | 'warn' | 'err';

export interface LogEntry {
  id: number;
  ts: string;
  level: LogLevel;
  tag: string;
  msg: string;
}

const MAX_LOGS = 200;

function nowTs(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

class AppLogger {
  private items: LogEntry[] = [];
  private seq = 0;
  private subs = new Set<(items: readonly LogEntry[]) => void>();
  private hooked = false;

  push(level: LogLevel, tag: string, msg: string) {
    const entry: LogEntry = {
      id: ++this.seq,
      ts: nowTs(),
      level,
      tag: tag.toUpperCase(),
      msg,
    };
    this.items.push(entry);
    if (this.items.length > MAX_LOGS) {
      this.items.splice(0, this.items.length - MAX_LOGS);
    }
    this.emit();
  }

  info(tag: string, msg: string) {
    this.push('info', tag, msg);
  }
  ok(tag: string, msg: string) {
    this.push('ok', tag, msg);
  }
  warn(tag: string, msg: string) {
    this.push('warn', tag, msg);
  }
  err(tag: string, msg: string) {
    this.push('err', tag, msg);
  }

  list(): readonly LogEntry[] {
    return this.items;
  }

  clear() {
    this.items = [];
    this.emit();
    this.info('LOG', 'Đã xóa nhật ký cũ');
  }

  subscribe(fn: (items: readonly LogEntry[]) => void): () => void {
    this.subs.add(fn);
    fn(this.items);
    return () => this.subs.delete(fn);
  }

  toText(): string {
    return this.items.map((e) => `[${e.ts}] [${e.level.toUpperCase()}] [${e.tag}] ${e.msg}`).join('\n');
  }

  installGlobalHooks() {
    if (this.hooked) return;
    this.hooked = true;
    window.addEventListener('error', (ev) => {
      this.err('SYS', ev.message || 'Lỗi runtime không xác định');
    });
    window.addEventListener('unhandledrejection', (ev) => {
      const r = ev.reason;
      const text = r instanceof Error ? r.message : typeof r === 'string' ? r : 'Promise bị từ chối';
      this.err('ASYNC', text);
    });
  }

  private emit() {
    for (const fn of this.subs) fn(this.items);
  }
}

export const appLog = new AppLogger();
