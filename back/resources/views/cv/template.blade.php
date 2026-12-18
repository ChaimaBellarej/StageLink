<!DOCTYPE html>
<html lang="fr">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>CV - {{ $cv['personal_info']['name'] }}</title>
    <style>
        @page { margin: 0; }
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body {
            font-family: DejaVu Sans, sans-serif;
            color: #1e293b;
            font-size: 11px;
            line-height: 1.4;
            background: white;
        }

        html, body {
            margin: 0;
            padding: 0;
        }

        /* SIDEBAR (Left) */
        .sidebar {
            position: fixed;
            top: 0;
            left: 0;
            bottom: 0;
            width: 30%;
            background-color: {{ $color }};
            color: white;
            padding: 40px 25px;
        }

        .side-photo-container {
            text-align: center;
            margin-bottom: 30px;
        }

        .side-photo {
            width: 140px;
            height: 140px;
            border-radius: 70px;
            border: 4px solid rgba(255, 255, 255, 0.2);
        }

        .side-name {
            font-size: 24px;
            font-weight: 900;
            text-transform: uppercase;
            text-align: center;
            margin-bottom: 5px;
            letter-spacing: 1px;
        }

        .side-title {
            font-size: 13px;
            text-align: center;
            opacity: 0.9;
            text-transform: uppercase;
            margin-bottom: 40px;
        }

        .side-section-title {
            font-size: 14px;
            font-weight: 800;
            text-transform: uppercase;
            border-bottom: 1.5px solid rgba(255, 255, 255, 0.3);
            padding-bottom: 8px;
            margin-bottom: 15px;
            letter-spacing: 1px;
        }

        .side-list {
            margin-bottom: 30px;
        }

        .side-item {
            font-size: 10.5px;
            margin-bottom: 10px;
        }

        /* MAIN CONTENT (Right) */
        .main-content {
            margin-left: 30%;
            padding: 40px 40px;
        }

        .pro-section {
            margin-bottom: 30px;
        }

        .pro-header-table {
            width: 100%;
            margin-bottom: 15px;
        }

        .icon-circle {
            width: 30px;
            height: 30px;
            background-color: {{ $color }};
            border-radius: 15px;
            text-align: center;
            color: white;
            font-weight: bold;
        }

        .pro-section-title {
            font-size: 16px;
            font-weight: 800;
            text-transform: uppercase;
            color: {{ $color }};
            padding-left: 12px;
            letter-spacing: 1px;
        }

        /* TIMELINE STRUCTURE */
        .timeline-table {
            width: 100%;
            border-collapse: collapse;
        }

        .timeline-table tr,
        .pro-section,
        .skill-table {
            page-break-inside: avoid;
        }

        .timeline-line-cell {
            width: 2px;
            background-color: #e2e8f0;
            position: relative;
            vertical-align: top;
        }

        .timeline-dot {
            width: 10px;
            height: 10px;
            background-color: white;
            border: 2px solid {{ $color }};
            border-radius: 5px;
            position: absolute;
            left: -4px;
            top: 5px;
        }

        .timeline-content-cell {
            padding-left: 25px;
            padding-bottom: 25px;
            vertical-align: top;
        }

        .pro-date {
            font-size: 10.5px;
            font-weight: 700;
            color: #64748b;
            margin-bottom: 3px;
        }

        .pro-company {
            font-size: 14px;
            font-weight: 800;
            color: #0f172a;
        }

        .pro-sub {
            font-size: 12px;
            font-weight: 700;
            color: {{ $color }};
            margin-bottom: 5px;
        }

        .pro-desc {
            font-size: 10.5px;
            color: #475569;
            text-align: justify;
        }

        /* SKILL BARS */
        .skill-table {
            width: 100%;
            margin-bottom: 10px;
        }

        .skill-name {
            font-size: 11px;
            font-weight: 700;
            margin-bottom: 4px;
        }

        .skill-bar-bg {
            width: 100%;
            height: 6px;
            background-color: #f1f5f9;
            border-radius: 3px;
        }

        .skill-bar-fill {
            height: 6px;
            background-color: {{ $color }};
            border-radius: 3px;
        }

        .tag {
            display: inline-block;
            background: #f1f5f9;
            padding: 2px 6px;
            border-radius: 3px;
            font-size: 9px;
            color: #64748b;
            margin-right: 4px;
            margin-bottom: 4px;
        }
    </style>
</head>
<body>

    <div class="sidebar">
        @if(!empty($cv['personal_info']['photo_url']))
        <div class="side-photo-container">
            <img src="{{ $cv['personal_info']['photo_url'] }}" class="side-photo">
        </div>
        @endif

        <div class="side-name">{{ $cv['personal_info']['name'] }}</div>
        <div class="side-title">{{ $cv['personal_info']['title'] }}</div>

        <div class="side-section-title">Contact</div>
        <div class="side-list">
            @if($cv['personal_info']['phone']) <div class="side-item"><b>Tel:</b> {{ $cv['personal_info']['phone'] }}</div> @endif
            @if($cv['personal_info']['city']) <div class="side-item"><b>Lieu:</b> {{ $cv['personal_info']['city'] }}</div> @endif
            @if($cv['personal_info']['email']) <div class="side-item"><b>Email:</b> {{ $cv['personal_info']['email'] }}</div> @endif
        </div>

        @if(count($cv['languages']) > 0)
        <div class="side-section-title">Langues</div>
        <div class="side-list">
            @foreach($cv['languages'] as $lang)
            <div class="side-item"><b>{{ $lang['name'] }}</b>: {{ $lang['level'] }}</div>
            @endforeach
        </div>
        @endif

        @if(!empty($cv['personal_info']['linkedin']) || !empty($cv['personal_info']['github']))
        <div class="side-section-title">Social</div>
        <div class="side-list">
            @if($cv['personal_info']['linkedin']) <div class="side-item">LinkedIn</div> @endif
            @if($cv['personal_info']['github']) <div class="side-item">GitHub</div> @endif
        </div>
        @endif
    </div>

    <div class="main-content">
                <!-- EDUCATION -->
                @if(count($cv['education']) > 0)
                <div class="pro-section">
                    <table class="pro-header-table">
                        <tr>
                            <td class="pro-section-title">Formation</td>
                        </tr>
                    </table>
                    <table class="timeline-table">
                        @foreach($cv['education'] as $edu)
                        <tr>
                            <td class="timeline-line-cell"><div class="timeline-dot"></div></td>
                            <td class="timeline-content-cell">
                                <div class="pro-date">{{ $edu['start_date'] }} - {{ $edu['end_date'] }}</div>
                                <div class="pro-company">{{ $edu['school'] }}</div>
                                <div class="pro-sub">{{ $edu['degree'] }}</div>
                            </td>
                        </tr>
                        @endforeach
                    </table>
                </div>
                @endif

                <!-- EXPERIENCE -->
                @if(count($cv['experiences']) > 0)
                <div class="pro-section">
                    <table class="pro-header-table">
                        <tr>
                            <td class="pro-section-title">Expérience Professionnelle</td>
                        </tr>
                    </table>
                    <table class="timeline-table">
                        @foreach($cv['experiences'] as $exp)
                        <tr>
                            <td class="timeline-line-cell"><div class="timeline-dot"></div></td>
                            <td class="timeline-content-cell">
                                <div class="pro-date">{{ $exp['start_date'] }} - {{ $exp['end_date'] }}</div>
                                <div class="pro-company">{{ $exp['company'] }}</div>
                                <div class="pro-sub">{{ $exp['title'] }}</div>
                                <div class="pro-desc">{{ $exp['description'] }}</div>
                            </td>
                        </tr>
                        @endforeach
                    </table>
                </div>
                @endif

                <!-- SKILLS -->
                @if(count($cv['skills']) > 0)
                <div class="pro-section">
                    <table class="pro-header-table">
                        <tr>
                            <td class="pro-section-title">Compétences & Expertise</td>
                        </tr>
                    </table>
                    <table style="width: 100%;">
                        <tr>
                            <td style="width: 48%; vertical-align: top;">
                                @foreach($cv['skills'] as $index => $skill)
                                    @if($index % 2 == 0)
                                    <div class="skill-table">
                                        <div class="skill-name">{{ $skill['name'] }}</div>
                                        <div class="skill-bar-bg"><div class="skill-bar-fill" style="width: {{ $skill['level'] }}%;"></div></div>
                                    </div>
                                    @endif
                                @endforeach
                            </td>
                            <td style="width: 4%;"></td>
                            <td style="width: 48%; vertical-align: top;">
                                @foreach($cv['skills'] as $index => $skill)
                                    @if($index % 2 != 0)
                                    <div class="skill-table">
                                        <div class="skill-name">{{ $skill['name'] }}</div>
                                        <div class="skill-bar-bg"><div class="skill-bar-fill" style="width: {{ $skill['level'] }}%;"></div></div>
                                    </div>
                                    @endif
                                @endforeach
                            </td>
                        </tr>
                    </table>
                </div>
                @endif

                <!-- PROJECTS -->
                @if(count($cv['projects']) > 0)
                <div class="pro-section">
                    <table class="pro-header-table">
                        <tr>
                            <td class="pro-section-title">Projets</td>
                        </tr>
                    </table>
                    @foreach($cv['projects'] as $p)
                    <div style="margin-bottom: 15px;">
                        <div class="pro-company">{{ $p['title'] }}</div>
                        <div class="pro-desc">{{ $p['description'] }}</div>
                        <div style="margin-top: 5px;">
                            @foreach($p['technologies'] as $t)
                            <span class="tag">{{ $t }}</span>
                            @endforeach
                        </div>
                    </div>
                    @endforeach
                </div>
                @endif

    </div>

</body>
</html>
