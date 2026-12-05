<?php
namespace App\Commands;
use CodeIgniter\CLI\BaseCommand;
use CodeIgniter\CLI\CLI;
class CmsSetup extends BaseCommand
{
    protected $group = 'CMS'; protected $name = 'cms:setup'; protected $description = 'Import existing website content without overwriting changes and create the first admin.';
    protected $options = ['--refresh-initial'=>'Refresh only seed documents that have never been edited (revision 1).'];
    public function run(array $params)
    {
        service('migrations')->latest(); $db = db_connect();
        $path = APPPATH.'Database/Seeds/site-content.json';
        $docs = json_decode(file_get_contents($path),true,64,JSON_THROW_ON_ERROR);
        $count = 0;
        foreach ($docs as $doc) {
            $doc['content'] = json_encode((new \App\Libraries\ContentStore())->validate($doc['content']),JSON_UNESCAPED_UNICODE|JSON_UNESCAPED_SLASHES|JSON_THROW_ON_ERROR);
            $existing = $db->table('cms_documents')->where('slug',$doc['slug'])->get()->getRowArray();
            if ($existing) {
                if (CLI::getOption('refresh-initial') && (int)$existing['revision']===1) $db->table('cms_documents')->where('id',$existing['id'])->update(['content'=>$doc['content']]);
                continue;
            }
            $db->table('cms_documents')->insert($doc+['published'=>1,'locked'=>1,'revision'=>1,'sort_order'=>0,'updated_at'=>gmdate('c')]); $count++;
        }
        (new \App\Libraries\BlogTaxonomy($db))->importSource(json_decode(file_get_contents(APPPATH.'Database/Seeds/blog-taxonomy.json'),true,64,JSON_THROW_ON_ERROR));
        if (!$db->table('cms_admins')->countAllResults()) {
            $email = getenv('CMS_ADMIN_EMAIL') ?: 'admin@pooyesh.local'; $password = bin2hex(random_bytes(12));
            $db->table('cms_admins')->insert(['email'=>$email,'password_hash'=>password_hash($password,PASSWORD_DEFAULT),'active'=>1]);
            file_put_contents(WRITEPATH.'admin-credentials.txt',"Email: $email\nPassword: $password\nChange this password from the admin dashboard after first login.\n");
            @chmod(WRITEPATH.'admin-credentials.txt',0600);
            CLI::write('Initial credentials saved to writable/admin-credentials.txt (not in Git).');
        }
        CLI::write("Imported $count new documents. Existing content and accounts preserved.");
    }
}
