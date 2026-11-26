<#macro emailLayout>
<!DOCTYPE html>
<html lang="${(locale.language)!'es'}" dir="${(ltr!true)?then('ltr','rtl')}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
</head>
<body style="margin:0;padding:0;background-color:#121214;font-family:'Segoe UI',Arial,Helvetica,sans-serif;color:#f4f4f5;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background-color:#121214;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:560px;background-color:#1a1a22;border:1px solid #2e2e38;border-top:4px solid #faa21f;border-radius:12px;overflow:hidden;">
          <tr>
            <td style="padding:22px 28px;border-bottom:1px solid #2e2e38;background-color:#16161d;text-align:center;">
              <span style="font-size:20px;font-weight:800;letter-spacing:2px;color:#faa21f;">PASAPALABRA</span><span style="font-size:20px;font-weight:800;letter-spacing:2px;color:#10b981;">.BET</span>
              <div style="margin-top:4px;font-size:11px;letter-spacing:3px;color:#a1a1aa;text-transform:uppercase;">DARK ARCADE EDITION</div>
            </td>
          </tr>
          <tr>
            <td style="padding:28px;color:#f4f4f5;font-size:15px;line-height:1.6;">
              <#nested>
            </td>
          </tr>
          <tr>
            <td style="padding:16px 28px;border-top:1px solid #2e2e38;background-color:#14141a;text-align:center;font-size:12px;color:#a1a1aa;">
              Pasapalabra.bet Arcade &bull; DACS 2026
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
</#macro>
