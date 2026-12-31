// Journal en PDF A4, généré sur l'iPhone, hors ligne (même contenu que la version web).
import UIKit

enum JournalPDF {
    private static let page = CGRect(x: 0, y: 0, width: 595.28, height: 841.89)
    private static let margin: CGFloat = 40

    static func data(_ r: JournalReport) -> Data {
        let body = UIFont.systemFont(ofSize: 9.5), bold = UIFont.boldSystemFont(ofSize: 9.5)
        let cols: [CGFloat] = [margin, margin + 62, margin + 150]
        let right = page.width - margin, bottom = page.height - margin - 20
        let teamW = cols[2] - cols[1] - 8, textW = right - cols[2]

        func height(_ s: String, _ f: UIFont, _ w: CGFloat) -> CGFloat {
            ceil((s as NSString).boundingRect(with: CGSize(width: w, height: .greatestFiniteMagnitude),
                                              options: [.usesLineFragmentOrigin, .usesFontLeading], attributes: [.font: f], context: nil).height)
        }
        func draw(_ s: String, _ f: UIFont, x: CGFloat, y: CGFloat, w: CGFloat, color: UIColor = .black) {
            (s as NSString).draw(with: CGRect(x: x, y: y, width: w, height: height(s, f, w)),
                                 options: [.usesLineFragmentOrigin, .usesFontLeading], attributes: [.font: f, .foregroundColor: color], context: nil)
        }

        return UIGraphicsPDFRenderer(bounds: page).pdfData { ctx in
            var y: CGFloat = 0
            var number = 0
            func line(_ y: CGFloat, _ color: UIColor, _ width: CGFloat) {
                let p = UIBezierPath()
                p.move(to: CGPoint(x: margin, y: y))
                p.addLine(to: CGPoint(x: right, y: y))
                p.lineWidth = width
                color.setStroke()
                p.stroke()
            }
            func newPage() {
                ctx.beginPage()
                number += 1
                draw(r.title, .boldSystemFont(ofSize: 15), x: margin, y: margin, w: right - margin)
                line(margin + 24, UIColor(red: 0.894, green: 0.157, blue: 0.204, alpha: 1), 1.5)
                draw("ECA Surveillance · aide à la surveillance · page \(number)", .systemFont(ofSize: 8), x: margin, y: page.height - margin, w: 400, color: .darkGray)
                y = margin + 34
            }
            func header() {
                draw("Heure", bold, x: cols[0], y: y, w: 60)
                draw("Équipe", bold, x: cols[1], y: y, w: teamW)
                draw("Événement", bold, x: cols[2], y: y, w: textW)
                y += 14
                line(y, .gray, 0.5)
                y += 4
            }
            newPage()
            for m in r.meta {
                draw(m, .systemFont(ofSize: 9), x: margin, y: y, w: right - margin)
                y += height(m, .systemFont(ofSize: 9), right - margin) + 2
            }
            y += 8
            header()
            for row in r.rows {
                let h = max(height(row.team, bold, teamW), height(row.text, body, textW))
                if y + h > bottom { newPage(); header() }
                draw(row.time, body, x: cols[0], y: y, w: 60)
                draw(row.team, bold, x: cols[1], y: y, w: teamW)
                draw(row.text, body, x: cols[2], y: y, w: textW)
                y += h + 4
            }
        }
    }
}
