<#import "template.ftl" as layout>
<@layout.emailLayout>
  <h2 style="margin:0 0 14px 0;font-size:18px;letter-spacing:1px;color:#faa21f;">${msg("passwordResetTitle")}</h2>
  <p style="margin:0 0 20px 0;color:#e4e4e7;">${msg("passwordResetIntro")}</p>
  <table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 22px 0;">
    <tr>
      <td align="center" style="border-radius:8px;background-color:#faa21f;">
        <a id="kc-reset-password-link" href="${link}" style="display:inline-block;padding:12px 24px;font-size:14px;font-weight:800;letter-spacing:1px;color:#121214;text-decoration:none;">
          ${msg("passwordResetCta")}
        </a>
      </td>
    </tr>
  </table>
  <p style="margin:0 0 8px 0;font-size:13px;color:#a1a1aa;">${msg("passwordResetFallback")}</p>
  <p style="margin:0 0 18px 0;font-size:12px;word-break:break-all;color:#faa21f;">
    <a href="${link}" style="color:#faa21f;">${link}</a>
  </p>
  <p style="margin:0 0 8px 0;font-size:13px;color:#a1a1aa;">${msg("passwordResetExpiration", linkExpirationFormatter(linkExpiration))}</p>
  <p style="margin:0;font-size:13px;color:#71717a;">${msg("passwordResetIgnore")}</p>
</@layout.emailLayout>
