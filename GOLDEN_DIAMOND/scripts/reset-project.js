#!/usr/bin/env node

/**
 * Dựng lại bộ khung Expo ban đầu, không phải công cụ làm sạch thông thường.
 * Tùy câu trả lời, script chuyển src/scripts và ảnh mẫu vào example hoặc xóa chúng,
 * sau đó tạo lại src/app cùng hai màn hình mẫu. Không chạy trong cửa hàng đang phát triển,
 * vì lựa chọn xóa sẽ xóa mã nguồn hiện tại.
 */

const fs = require("fs");
const path = require("path");
const readline = require("readline");

// Script scaffold nguy hiểm: khi chạy có thể di chuyển hoặc xóa src/scripts và asset mẫu.
const root = process.cwd();
const oldDirs = ["src", "scripts"];
const exampleDir = "example";
const newAppDir = "src/app";
const exampleDirPath = path.join(root, exampleDir);
// Danh sách ảnh mẫu của Expo có thể chuyển đi hoặc xóa cùng các thư mục nguồn cũ.
const exampleAssets = [
  "expo-badge.png",
  "expo-badge-white.png",
  "expo-logo.png",
  "logo-glow.png",
  "react-logo.png",
  "react-logo@2x.png",
  "react-logo@3x.png",
  "tutorial-web.png",
  "tabIcons",
];

// Nội dung mẫu sẽ ghi ra hai route mới khi reset; không phải mã chạy hiện tại của cửa hàng.
const indexContent = `import { Text, View, StyleSheet } from "react-native";

export default function Index() {
  return (
    <View style={styles.container}>
      <Text>Edit src/app/index.tsx to edit this screen.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
`;

const layoutContent = `import { Stack } from "expo-router";

export default function RootLayout() {
  return <Stack />;
}
`;

// Đọc lựa chọn tương tác trước khi thực hiện thao tác di chuyển/xóa file.
const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

/**
 * Thực hiện việc dựng lại bộ khung theo lựa chọn người dùng.
 * userInput là "y" để giữ mã cũ trong example hoặc "n" để xóa mã cũ.
 */
const moveDirectories = async (userInput) => {
  try {
    if (userInput === "y") {
      // Tạo nơi chứa bản sao cũ để người dùng còn xem hoặc khôi phục tham khảo.
      await fs.promises.mkdir(exampleDirPath, { recursive: true });
      await fs.promises.mkdir(path.join(exampleDirPath, "assets/images"), { recursive: true });
      console.log(`📁 /${exampleDir} directory created.`);
    }

    // Chuyển hoặc xóa từng thư mục nguồn cũ theo lựa chọn ở trên.
    for (const dir of oldDirs) {
      const oldDirPath = path.join(root, dir);
      if (fs.existsSync(oldDirPath)) {
        if (userInput === "y") {
          const newDirPath = path.join(root, exampleDir, dir);
          await fs.promises.rename(oldDirPath, newDirPath);
          console.log(`➡️ /${dir} moved to /${exampleDir}/${dir}.`);
        } else {
          await fs.promises.rm(oldDirPath, { recursive: true, force: true });
          console.log(`❌ /${dir} deleted.`);
        }
      } else {
        console.log(`➡️ /${dir} does not exist, skipping.`);
      }
    }

    // Xử lý ảnh mẫu giống các thư mục nguồn để không để lại tài nguyên thừa.
    for (const asset of exampleAssets) {
      const assetPath = path.join(root, "assets/images", asset);
      if (fs.existsSync(assetPath)) {
        if (userInput === "y") {
          const newAssetPath = path.join(exampleDirPath, "assets/images", asset);
          await fs.promises.rename(assetPath, newAssetPath);
          console.log(
            `➡️ /assets/images/${asset} moved to /${exampleDir}/assets/images/${asset}.`
          );
        } else {
          await fs.promises.rm(assetPath, { recursive: true, force: true });
          console.log(`❌ /assets/images/${asset} deleted.`);
        }
      }
    }

    // Tạo thư mục route mới sau khi xử lý mã cũ.
    const newAppDirPath = path.join(root, newAppDir);
    await fs.promises.mkdir(newAppDirPath, { recursive: true });
    console.log("\n📁 New /src/app directory created.");

    // Ghi màn hình trang đầu mẫu của ứng dụng Expo.
    const indexPath = path.join(newAppDirPath, "index.tsx");
    await fs.promises.writeFile(indexPath, indexContent);
    console.log("📄 src/app/index.tsx created.");

    // Ghi cấu hình điều hướng dạng Stack tối giản.
    const layoutPath = path.join(newAppDirPath, "_layout.tsx");
    await fs.promises.writeFile(layoutPath, layoutContent);
    console.log("📄 src/app/_layout.tsx created.");

    console.log("\n✅ Project reset complete. Next steps:");
    console.log(
      `1. Run \`npx expo start\` to start a development server.\n2. Edit src/app/index.tsx to edit the main screen.\n3. Put all your application code in /src, only screens and layout files should be in /src/app.${
        userInput === "y"
          ? `\n4. Delete the /${exampleDir} directory when you're done referencing it.`
          : ""
      }`
    );
  } catch (error) {
    console.error(`❌ Error during script execution: ${error.message}`);
  }
};

rl.question(
  "Do you want to move existing files to /example instead of deleting them? (Y/n): ",
  (answer) => {
    const userInput = answer.trim().toLowerCase() || "y";
    if (userInput === "y" || userInput === "n") {
      moveDirectories(userInput).finally(() => rl.close());
    } else {
      console.log("❌ Invalid input. Please enter 'Y' or 'N'.");
      rl.close();
    }
  }
);
