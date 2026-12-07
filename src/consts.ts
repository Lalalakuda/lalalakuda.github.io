// サイト全体で使う基本情報。ここを書き換えると全ページに反映されます。

export const SITE_TITLE = 'ラララクダのほねやすめ処';
export const SITE_DESCRIPTION = 'ラララクダのノート';
export const AUTHOR_NAME = 'ラララクダ';

// 不要なリンクは空文字 '' にすると表示されません
export const LINKS = {
  github: 'https://github.com/Lalalakuda',
  x: 'https://x.com/lakudarigaku',
  youtube: 'https://www.youtube.com/@%E3%83%A9%E3%82%AF%E3%83%80%E7%90%86%E5%AD%A6', // @ラクダ理学
};

// 訪問者カウンター（GoatCounter）。登録したコード（○○.goatcounter.com の ○○）を入れると有効になります
export const GOATCOUNTER_CODE = 'lalalakuda';

// コメント欄（Firebase）。Firebase のプロジェクト設定に出てくる値を入れると、記事の下にコメント欄が表示されます。
// apiKey などはサイトに公開されても問題ない値です（守りは Firestore のルールで行います）。
export const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyCBfHD1e0uP1SkAVHg7cXXw41lO_zk91xw',
  authDomain: 'lalalakuda-blog.firebaseapp.com',
  projectId: 'lalalakuda-blog',
  appId: '1:194399896280:web:d44da19e1f26d00fcf8dad',
};
