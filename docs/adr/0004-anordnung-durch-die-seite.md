# 0004 Die Seite ordnet die Bausteine an

Claude beschreibt jede Ansicht als Baum aus Bausteinen. Die Seite verteilt die Elemente auf einem Raster und bricht Texte um oder kürzt sie. Damit ergänzt diese Entscheidung [ADR 0002](0002-produktskizze-als-bausteine-statt-svg.md).

Bei einer festen Position für jedes Element überlappten sich Teile der Skizze und Texte ragten über ihre Rahmen hinaus. Die automatische Anordnung berücksichtigt auch die verfügbare Breite. Dafür braucht der Baukasten mehr Bausteintypen und Claude kann einzelne Teile nur innerhalb der vorgegebenen Anordnung platzieren.
