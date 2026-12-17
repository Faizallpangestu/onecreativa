import { ExternalLink, FileText } from "lucide-react";
import { budgetImageUrl } from "../utils/budgetApi";

export default function BudgetAttachment({ request, requestId = request.id }) {
  const attachments = Array.isArray(request.attachments)
    ? request.attachments
    : [
        ...(request.attachment_key ? [{ attachment_type: "file", attachment_key: request.attachment_key, attachment_name: request.attachment_name }] : []),
        ...(request.attachment_link ? [{ attachment_type: "link", attachment_link: request.attachment_link }] : []),
      ];
  if (!attachments.length) return null;
  return <div className="rab-attachment">
    <h3>Lampiran Pengajuan</h3>
    {attachments.map((attachment, index) => {
      if (attachment.attachment_type === "link" && /^https?:\/\//i.test(attachment.attachment_link || "")) {
        return <a className="rab-attachment-link" key={attachment.id || `${attachment.attachment_link}-${index}`} href={attachment.attachment_link} target="_blank" rel="noopener noreferrer"><ExternalLink size={16} /><span>{attachment.attachment_link}</span></a>;
      }
      if (!attachment.attachment_key) return null;
      const url = budgetImageUrl(requestId, attachment.attachment_key);
      const isImage = (attachment.attachment_mime || "").startsWith("image/");
      return <a className={isImage ? "rab-attachment-image" : "rab-attachment-link"} key={attachment.id || `${attachment.attachment_key}-${index}`} href={url} target="_blank" rel="noopener noreferrer">
        {isImage ? <img src={url} alt={attachment.attachment_name || "Lampiran RAB"} loading="lazy" /> : <FileText size={16} />}
        <span>{attachment.attachment_name || "Lampiran file"}</span><ExternalLink size={14} />
      </a>;
    })}
  </div>;
}
