// DARE Arcade for iMessage: pick a game in the Messages app drawer and send it as a bubble.
// Take-your-turn games (Chess, Connect, Dice, Spades) start a real match on darearcade.vercel.app first, so the bubble
// opens straight into that match. Every other game sends its link with the game's card.
// Tapping a DARE bubble opens the game in Safari (or the Home Screen app), where the match is played.
//
// UNTESTED: written without a Mac. See ../README.md for how to build it.
import UIKit
import Messages

final class MessagesViewController: MSMessagesAppViewController, UICollectionViewDataSource, UICollectionViewDelegate {
    private var collection: UICollectionView!
    private let header = UILabel()
    private let images = NSCache<NSURL, UIImage>()
    private var sections: [(title: String, games: [Game])] {
        [("Take-your-turn", Arcade.turnGames), ("All games", Arcade.games.filter { !$0.turns })]
    }

    // A stable id for this phone, the same shape the arcade uses for players (lowercase letters and digits).
    private var peer: String {
        let key = "dare-peer"
        if let p = UserDefaults.standard.string(forKey: key) { return p }
        let abc = Array("abcdefghijklmnopqrstuvwxyz0123456789")
        let p = String((0..<12).map { _ in abc[Int.random(in: 0..<abc.count)] })
        UserDefaults.standard.set(p, forKey: key)
        return p
    }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(red: 0.04, green: 0.035, blue: 0.03, alpha: 1)
        header.text = "DARE ARCADE"
        header.font = .systemFont(ofSize: 13, weight: .heavy)
        header.textColor = UIColor(red: 0.91, green: 0.77, blue: 0.42, alpha: 1)
        header.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(header)

        let layout = UICollectionViewFlowLayout()
        layout.itemSize = CGSize(width: 76, height: 98)
        layout.minimumInteritemSpacing = 10
        layout.minimumLineSpacing = 14
        layout.sectionInset = UIEdgeInsets(top: 8, left: 14, bottom: 18, right: 14)
        layout.headerReferenceSize = CGSize(width: 100, height: 26)
        collection = UICollectionView(frame: .zero, collectionViewLayout: layout)
        collection.backgroundColor = .clear
        collection.dataSource = self
        collection.delegate = self
        collection.register(GameCell.self, forCellWithReuseIdentifier: "g")
        collection.register(SectionHeader.self, forSupplementaryViewOfKind: UICollectionView.elementKindSectionHeader, withReuseIdentifier: "h")
        collection.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(collection)
        NSLayoutConstraint.activate([
            header.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor, constant: 10),
            header.leadingAnchor.constraint(equalTo: view.leadingAnchor, constant: 16),
            collection.topAnchor.constraint(equalTo: header.bottomAnchor, constant: 4),
            collection.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            collection.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            collection.bottomAnchor.constraint(equalTo: view.bottomAnchor),
        ])
    }

    // MARK: grid
    func numberOfSections(in collectionView: UICollectionView) -> Int { sections.count }
    func collectionView(_ cv: UICollectionView, numberOfItemsInSection s: Int) -> Int { sections[s].games.count }
    func collectionView(_ cv: UICollectionView, cellForItemAt ip: IndexPath) -> UICollectionViewCell {
        let cell = cv.dequeueReusableCell(withReuseIdentifier: "g", for: ip) as! GameCell
        let g = sections[ip.section].games[ip.item]
        cell.name.text = g.name
        cell.icon.image = nil
        load(g.icon) { img in if cv.indexPath(for: cell) == ip { cell.icon.image = img } }
        return cell
    }
    func collectionView(_ cv: UICollectionView, viewForSupplementaryElementOfKind kind: String, at ip: IndexPath) -> UICollectionReusableView {
        let h = cv.dequeueReusableSupplementaryView(ofKind: kind, withReuseIdentifier: "h", for: ip) as! SectionHeader
        h.label.text = sections[ip.section].title.uppercased()
        return h
    }
    func collectionView(_ cv: UICollectionView, didSelectItemAt ip: IndexPath) {
        let g = sections[ip.section].games[ip.item]
        if g.turns { startMatch(g) } else { send(g, url: URL(string: "\(Arcade.origin)/s/\(g.slug)")!, caption: g.name, sub: g.pitch) }
    }

    // MARK: sending
    private func startMatch(_ g: Game) {
        var req = URLRequest(url: URL(string: "\(Arcade.origin)/api/turn")!)
        req.httpMethod = "POST"
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        req.httpBody = try? JSONSerialization.data(withJSONObject: ["op": "create", "game": g.slug, "peer": peer, "nick": nick, "open": true])
        URLSession.shared.dataTask(with: req) { data, _, _ in
            let id = (try? JSONSerialization.jsonObject(with: data ?? Data())) .flatMap { $0 as? [String: Any] }?["id"] as? String
            DispatchQueue.main.async {
                guard let id = id else { return self.alert("Couldn't start a match. Check your connection and try again.") }
                // An open match: nobody is seated yet. Whoever taps the bubble first sits first and moves first
                let url = URL(string: "\(Arcade.origin)/s/\(g.slug)/m/\(id)")!
                self.send(g, url: url, caption: "\(g.name) match", sub: "Tap to play. Take your turn whenever you're ready.")
            }
        }.resume()
    }

    private var nick: String {
        get { UserDefaults.standard.string(forKey: "dare-nick") ?? "" }
    }

    private func send(_ g: Game, url: URL, caption: String, sub: String) {
        guard let convo = activeConversation else { return }
        let layout = MSMessageTemplateLayout()
        layout.caption = caption
        layout.subcaption = sub
        layout.trailingCaption = "DARE Arcade"
        let msg = MSMessage(session: MSSession())
        msg.url = url
        msg.summaryText = "\(caption) in the DARE Arcade"
        load(g.card) { img in
            layout.image = img
            msg.layout = layout
            convo.insert(msg) { err in if let err = err { self.alert(err.localizedDescription) } }
            self.requestPresentationStyle(.compact)
        }
    }

    // Tapping a DARE bubble: open the game on the web, where the match lives
    override func didSelect(_ message: MSMessage, conversation: MSConversation) {
        guard let url = message.url else { return }
        extensionContext?.open(url, completionHandler: nil)
    }
    override func willBecomeActive(with conversation: MSConversation) {
        if let url = conversation.selectedMessage?.url { extensionContext?.open(url, completionHandler: nil) }
    }

    // MARK: helpers
    private func load(_ url: URL, _ done: @escaping (UIImage?) -> Void) {
        if let img = images.object(forKey: url as NSURL) { return done(img) }
        URLSession.shared.dataTask(with: url) { data, _, _ in
            let img = data.flatMap(UIImage.init(data:))
            if let img = img { self.images.setObject(img, forKey: url as NSURL) }
            DispatchQueue.main.async { done(img) }
        }.resume()
    }
    private func alert(_ text: String) {
        let a = UIAlertController(title: "DARE Arcade", message: text, preferredStyle: .alert)
        a.addAction(UIAlertAction(title: "OK", style: .default))
        present(a, animated: true)
    }
}

final class GameCell: UICollectionViewCell {
    let icon = UIImageView()
    let name = UILabel()
    override init(frame: CGRect) {
        super.init(frame: frame)
        icon.layer.cornerRadius = 16
        icon.layer.cornerCurve = .continuous
        icon.clipsToBounds = true
        icon.backgroundColor = UIColor(white: 0.12, alpha: 1)
        name.font = .systemFont(ofSize: 11, weight: .semibold)
        name.textColor = UIColor(white: 0.9, alpha: 1)
        name.textAlignment = .center
        name.numberOfLines = 2
        for v in [icon, name] { v.translatesAutoresizingMaskIntoConstraints = false; contentView.addSubview(v) }
        NSLayoutConstraint.activate([
            icon.topAnchor.constraint(equalTo: contentView.topAnchor),
            icon.centerXAnchor.constraint(equalTo: contentView.centerXAnchor),
            icon.widthAnchor.constraint(equalToConstant: 64), icon.heightAnchor.constraint(equalToConstant: 64),
            name.topAnchor.constraint(equalTo: icon.bottomAnchor, constant: 5),
            name.leadingAnchor.constraint(equalTo: contentView.leadingAnchor),
            name.trailingAnchor.constraint(equalTo: contentView.trailingAnchor),
        ])
    }
    required init?(coder: NSCoder) { fatalError() }
}

final class SectionHeader: UICollectionReusableView {
    let label = UILabel()
    override init(frame: CGRect) {
        super.init(frame: frame)
        label.font = .systemFont(ofSize: 11, weight: .bold)
        label.textColor = UIColor(white: 0.55, alpha: 1)
        label.translatesAutoresizingMaskIntoConstraints = false
        addSubview(label)
        NSLayoutConstraint.activate([label.leadingAnchor.constraint(equalTo: leadingAnchor, constant: 16), label.centerYAnchor.constraint(equalTo: centerYAnchor)])
    }
    required init?(coder: NSCoder) { fatalError() }
}
