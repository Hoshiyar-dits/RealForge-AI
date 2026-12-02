"use client"

import { FileTextIcon, RotateCwIcon, Trash2Icon } from "lucide-react"
import { Button } from "@/components/ui/button"
import { DocTypeBadge, IngestStatusBadge } from "@/components/documents/document-badges"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { formatBytes, formatDate } from "@/lib/format"
import type { DocumentItem } from "@/lib/types"

export function DocumentsTable({ documents, canDelete = false, onDelete, onRetry }: { documents: DocumentItem[]; canDelete?: boolean; onDelete?: (document: DocumentItem) => void; onRetry?: (document: DocumentItem) => void }) {
  return (
    <div className="overflow-hidden rounded-xl border bg-card">
      <Table>
        <TableHeader>
          <TableRow className="bg-muted/50">
            <TableHead>Document</TableHead>
            <TableHead>Type</TableHead>
            <TableHead>Status</TableHead>
            <TableHead className="hidden lg:table-cell">Uploaded</TableHead>
              {canDelete && <TableHead className="w-12" />}
          </TableRow>
        </TableHeader>
        <TableBody>
          {documents.map((document) => (
            <TableRow key={document.id}>
              <TableCell>
                <div className="flex items-center gap-3">
                  <div className="flex size-9 shrink-0 items-center justify-center rounded-md bg-primary/10 text-primary">
                    <FileTextIcon className="size-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="max-w-64 truncate font-medium">{document.title}</p>
                    <p className="max-w-64 truncate text-xs text-muted-foreground">
                      {document.file_name} · {formatBytes(document.file_size)}
                    </p>
                  </div>
                </div>
              </TableCell>
              <TableCell>
                <DocTypeBadge type={document.doc_type} />
              </TableCell>
              <TableCell>
                <IngestStatusBadge status={document.ingest_status} />
                {(document.ingest_status === "pending" || document.ingest_status === "failed") && (document.chunks_total > 0 || document.pages_total > 0) && <IngestProgress document={document} />}
              </TableCell>
              <TableCell className="hidden text-muted-foreground lg:table-cell">{formatDate(document.created_at)}</TableCell>
              {canDelete && <TableCell className="text-right"><div className="flex justify-end gap-1">
                {document.ingest_status === "failed" && onRetry && <Button variant="ghost" size="icon" aria-label={`Retry processing ${document.title}`} title="Retry document processing" onClick={() => onRetry(document)}><RotateCwIcon className="size-4 text-amber-700" /></Button>}
                <Button variant="ghost" size="icon" aria-label={`Remove ${document.title}`} title={document.ingest_status === "pending" ? "Wait for processing to finish" : "Remove document"} disabled={document.ingest_status === "pending"} onClick={() => onDelete?.(document)}><Trash2Icon className="size-4 text-muted-foreground hover:text-destructive" /></Button>
              </div></TableCell>}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  )
}

function IngestProgress({ document }: { document: DocumentItem }) {
  const chunkStage = document.chunks_total > 0
  const done = chunkStage ? document.chunks_done : document.pages_done
  const total = chunkStage ? document.chunks_total : document.pages_total
  const percent = total ? Math.round((done / total) * 100) : 0
  const label = chunkStage
    ? `${document.ingest_status === "failed" ? "Stopped at" : "Embedding"} ${done} of ${total} chunks`
    : total ? `Reading page ${done} of ${total} · ${percent}%` : "Preparing document…"

  return (
    <div className="mt-2 w-40 space-y-1">
      <div className="h-1.5 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-full rounded-full bg-amber-500 transition-all" style={{ width: `${percent}%` }} />
      </div>
      <p className="text-xs text-muted-foreground">{label}</p>
    </div>
  )
}
