<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="UTF-8">
    <title>Convention de Stage - StageLink</title>
    <style>
        @page { margin: 100px 50px; }
        body {
            font-family: 'Helvetica', 'Arial', sans-serif;
            color: #2c3e50;
            line-height: 1.6;
            font-size: 12px;
        }
        .header {
            position: fixed;
            top: -60px;
            left: 0;
            right: 0;
            height: 50px;
            border-bottom: 2px solid #612D53;
            padding-bottom: 10px;
        }
        .footer {
            position: fixed;
            bottom: -60px;
            left: 0;
            right: 0;
            height: 30px;
            text-align: center;
            font-size: 10px;
            color: #7f8c8d;
            border-top: 1px solid #eee;
            padding-top: 5px;
        }
        .logo {
            float: left;
            font-size: 24px;
            font-weight: bold;
            color: #612D53;
        }
        .doc-title {
            text-align: center;
            margin: 40px 0;
            text-transform: uppercase;
            font-size: 20px;
            color: #612D53;
            letter-spacing: 2px;
        }
        .section {
            margin-bottom: 25px;
        }
        .section-title {
            font-weight: bold;
            background: #fdf2f8;
            padding: 5px 10px;
            margin-bottom: 10px;
            border-left: 4px solid #853953;
            color: #853953;
        }
        .grid {
            width: 100%;
            margin-bottom: 15px;
        }
        .grid td {
            padding: 5px;
            vertical-align: top;
        }
        .label {
            font-weight: bold;
            width: 150px;
            color: #7f8c8d;
        }
        .content {
            color: #2c3e50;
        }
        .signatures {
            margin-top: 50px;
            width: 100%;
        }
        .signature-box {
            width: 33%;
            float: left;
            text-align: center;
        }
        .signature-space {
            height: 80px;
            border: 1px dashed #ddd;
            margin: 10px;
            border-radius: 5px;
        }
        .page-break {
            page-break-after: always;
        }
    </style>
</head>
<body>
    <div class="header">
        <div class="logo">StageLink</div>
        <div style="float: right; color: #853953; font-weight: bold;">Convention n° {{ $candidature->id }}-{{ date('Y') }}</div>
    </div>

    <div class="footer">
        StageLink — Plateforme de mise en relation stagiaires & entreprises — www.stagelink.tn
    </div>

    <div class="doc-title">Convention de Stage</div>

    <div class="section">
        <p>Entre les soussignés :</p>
        
        <div class="section-title">1. L'ENTREPRISE D'ACCUEIL</div>
        <table class="grid">
            <tr>
                <td class="label">Raison sociale :</td>
                <td class="content"><strong>{{ $candidature->offre->entreprise->name }}</strong></td>
            </tr>
            <tr>
                <td class="label">Adresse :</td>
                <td class="content">{{ $candidature->offre->entreprise->address ?? 'Non spécifiée' }}</td>
            </tr>
            <tr>
                <td class="label">Représentée par :</td>
                <td class="content">{{ $candidature->offre->entreprise->email }}</td>
            </tr>
            <tr>
                <td class="label">Matricule Fiscale :</td>
                <td class="content">{{ $candidature->offre->entreprise->matricule_fiscale ?? 'N/A' }}</td>
            </tr>
        </table>

        <div class="section-title">2. LE STAGIAIRE</div>
        <table class="grid">
            <tr>
                <td class="label">Nom et Prénom :</td>
                <td class="content"><strong>{{ $candidature->etudiant->name }}</strong></td>
            </tr>
            <tr>
                <td class="label">Établissement :</td>
                <td class="content">{{ $candidature->etudiant->university ?? 'Non spécifié' }}</td>
            </tr>
            <tr>
                <td class="label">Filière :</td>
                <td class="content">{{ $candidature->etudiant->field_of_study ?? 'Non spécifiée' }} (Niveau : {{ $candidature->etudiant->level ?? 'N/A' }})</td>
            </tr>
            <tr>
                <td class="label">Email :</td>
                <td class="content">{{ $candidature->etudiant->email }}</td>
            </tr>
        </table>

        <div class="section-title">3. LE STAGE</div>
        <table class="grid">
            <tr>
                <td class="label">Intitulé du projet :</td>
                <td class="content">{{ $candidature->offre->titre }}</td>
            </tr>
            <tr>
                <td class="label">Type de stage :</td>
                <td class="content">{{ $candidature->offre->type_stage }}</td>
            </tr>
            <tr>
                <td class="label">Lieu du stage :</td>
                <td class="content">{{ $candidature->offre->lieu }}</td>
            </tr>
            <tr>
                <td class="label">Gratification :</td>
                <td class="content">{{ $candidature->offre->remuneration ? number_format($candidature->offre->remuneration, 2) . ' TND' : 'Non rémunéré' }}</td>
            </tr>
        </table>
    </div>

    <div class="section">
        <div class="section-title">ARTICLES GÉNÉRAUX</div>
        <p><strong>Article 1 - Objet de la convention :</strong> La présente convention règle les rapports entre l'entreprise d'accueil et le stagiaire dans le cadre d'un stage de formation professionnelle.</p>
        <p><strong>Article 2 - Statut du stagiaire :</strong> Le stagiaire demeure sous son statut d'étudiant. Il est soumis au règlement intérieur de l'entreprise.</p>
        <p><strong>Article 3 - Assurance :</strong> Le stagiaire doit être couvert par une assurance responsabilité civile et accident de travail couvrant la période du stage.</p>
    </div>

    <div class="signatures">
        <div class="signature-box">
            <strong>L'Entreprise</strong><br>
            <small>(Cachet et Signature)</small>
            <div class="signature-space"></div>
        </div>
        <div class="signature-box">
            <strong>Le Stagiaire</strong><br>
            <small>(Signature)</small>
            <div class="signature-space"></div>
        </div>
        <div class="signature-box">
            <strong>L'Établissement</strong><br>
            <small>(Visa)</small>
            <div class="signature-space"></div>
        </div>
    </div>

    <div style="clear: both; margin-top: 40px; font-size: 10px; color: #94a3b8; text-align: right;">
        Généré automatiquement par StageLink le {{ date('d/m/Y à H:i') }}
    </div>
</body>
</html>
