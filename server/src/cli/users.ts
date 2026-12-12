// Manage accounts from the terminal (accounts mode):
//   npm run users -- add <username> <password>
//   npm run users -- remove <username>
//   npm run users -- list
import { createUser, listUsers, removeUser } from "../lib/auth.js";

const [command, username, password] = process.argv.slice(2);

function usage(): never {
  console.log("Usage:\n  npm run users -- add <username> <password>\n  npm run users -- remove <username>\n  npm run users -- list");
  process.exit(1);
}

switch (command) {
  case "add": {
    if (!username || !password) usage();
    const result = createUser(username, password);
    if (!result.ok) {
      console.error(`Could not add "${username}": ${result.message}`);
      process.exit(1);
    }
    console.log(`Added account "${username.trim().toLowerCase()}".`);
    break;
  }
  case "remove": {
    if (!username) usage();
    console.log(removeUser(username) ? `Removed "${username}". Their login stops working right away.` : `No account named "${username}".`);
    break;
  }
  case "list": {
    const users = listUsers();
    console.log(users.length ? users.join("\n") : "No accounts yet.");
    break;
  }
  default:
    usage();
}
