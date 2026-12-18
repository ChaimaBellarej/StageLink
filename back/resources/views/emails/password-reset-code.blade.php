<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="UTF-8">
    <title>Code de reinitialisation StageLink</title>
</head>
<body style="margin:0;padding:0;background:#f4f5f7;font-family:Arial,sans-serif;color:#2c2c2c;">
    <div style="max-width:560px;margin:0 auto;padding:32px 16px;">
        <div style="background:#ffffff;border-radius:18px;padding:32px;border:1px solid #ece8ef;box-shadow:0 10px 30px rgba(97,45,83,0.08);">
            <div style="display:inline-block;padding:6px 12px;border-radius:999px;background:#f3e7ed;color:#853953;font-size:12px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;">
                Reinitialisation du mot de passe
            </div>

            <h1 style="margin:20px 0 12px;font-size:28px;line-height:1.2;color:#612d53;">
                Bonjour {{ trim((string) $user->name) !== '' ? $user->name : 'Utilisateur' }},
            </h1>

            <p style="margin:0 0 18px;font-size:15px;line-height:1.7;color:#4b5563;">
                Nous avons recu une demande de reinitialisation de mot de passe pour votre compte StageLink.
                Utilisez le code ci-dessous pour continuer.
            </p>

            <div style="margin:24px 0;padding:18px 20px;border-radius:16px;background:linear-gradient(135deg,#853953,#612d53);text-align:center;">
                <span style="display:block;font-size:34px;line-height:1;letter-spacing:10px;font-weight:800;color:#ffffff;">
                    {{ $code }}
                </span>
            </div>

            <p style="margin:0 0 10px;font-size:14px;line-height:1.7;color:#4b5563;">
                Ce code expire dans <strong>{{ $expiresInMinutes }} minutes</strong> et ne peut etre utilise qu une seule fois.
            </p>

            <p style="margin:0;font-size:14px;line-height:1.7;color:#6b7280;">
                Si vous n etes pas a l origine de cette demande, ignorez simplement cet email.
            </p>
        </div>
    </div>
</body>
</html>
